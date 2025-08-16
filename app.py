import streamlit as st
import os
import time
import re
import shutil
import pandas as pd
from PyPDF2 import PdfReader
from langchain.text_splitter import RecursiveCharacterTextSplitter
from langchain_google_genai import GoogleGenerativeAIEmbeddings, ChatGoogleGenerativeAI
from langchain_community.vectorstores import FAISS
from langchain.prompts import PromptTemplate
from langchain.chains.question_answering import load_qa_chain
from dotenv import load_dotenv
import google.generativeai as genai
import nest_asyncio

# Allow async in Streamlit
nest_asyncio.apply()

# Load API key
load_dotenv()
genai.configure(api_key=os.getenv("GOOGLE_API_KEY"))

# =======================
# PDF PROCESSING FUNCTIONS
# =======================
def extract_order_blocks(pdf_docs):
    all_blocks = []
    for pdf in pdf_docs:
        pdf_reader = PdfReader(pdf)
        text = "\n".join(page.extract_text() for page in pdf_reader.pages if page.extract_text())
        order_blocks = re.split(r"(Order\s*ID\s*:\s*\d+)", text, flags=re.IGNORECASE)
        if len(order_blocks) > 1:
            combined = [order_blocks[i] + order_blocks[i+1] for i in range(1, len(order_blocks), 2)]
            all_blocks.extend(combined)
        else:
            all_blocks.append(text)
    return all_blocks

def chunk_orders(order_blocks):
    splitter = RecursiveCharacterTextSplitter(chunk_size=3000, chunk_overlap=200)
    chunks = []
    for block in order_blocks:
        chunks.extend(splitter.split_text(block))
    return chunks

def save_vector_store(chunks):
    embeddings = GoogleGenerativeAIEmbeddings(model="models/embedding-001")
    vector_store = FAISS.from_texts(chunks, embedding=embeddings)
    vector_store.save_local("vector_store_orders")

# =======================
# AI CHAIN FUNCTIONS
# =======================
def get_conversational_chain():
    prompt_template = """
    You are an expert assistant for analyzing order and product reports.
    Answer using ONLY the provided context.
    If the answer is not in the context, reply:
    "I am sorry, the answer is not available in this context."

    Context:
    {context}

    Question:
    {question}
    """
    model = ChatGoogleGenerativeAI(model="gemini-2.0-flash")
    prompt = PromptTemplate(template=prompt_template, input_variables=["context", "question"])
    return load_qa_chain(llm=model, chain_type="stuff", prompt=prompt)

def query_orders(user_question):
    embeddings = GoogleGenerativeAIEmbeddings(model="models/embedding-001")
    db = FAISS.load_local("vector_store_orders", embeddings, allow_dangerous_deserialization=True)
    docs = db.similarity_search(user_question, k=5)
    chain = get_conversational_chain()
    response = chain({"input_documents": docs, "question": user_question}, return_only_outputs=True)
    matching_texts = "\n\n---\n\n".join([d.page_content for d in docs])
    return response["output_text"], matching_texts

# =======================
# PARSING ORDERS
# =======================
STATUS_WORDS = ["Pending", "Returned", "Completed", "Cancelled", "Processing"]
DELIVERY_WORDS = ["DROPPEX", "TGM", "FedEx", "TV", "Jeans", "Lesbti"]

def _safe_find(pattern, text, flags=0, default=""):
    m = re.search(pattern, text, flags)
    return m.group(1).strip() if m else default

def _extract_total_near_status(block):
    status_match = re.search(r"(Pending|Returned|Completed|Cancelled|Processing)", block, re.IGNORECASE)
    if status_match:
        start = max(0, status_match.start() - 60)
        end = min(len(block), status_match.end() + 60)
        window = block[start:end]
        num = re.search(r"\b\d{1,5}[.,]\d{2}\b", window)
        if num:
            return num.group(0).replace(",", ".")
    num2 = re.search(r"\b\d{1,5}[.,]\d{2}\b", block)
    return num2.group(0).replace(",", ".") if num2 else ""

def _extract_order_id(block):
    oid = _safe_find(r"Order\s*ID\s*[:\s]*([0-9]{1,8})", block, re.IGNORECASE)
    if oid:
        return oid
    near_order = re.search(r"Order.*", block, re.IGNORECASE)
    if near_order:
        line = near_order.group(0)
        m = re.search(r"\b([0-9]{1,8})\b", line)
        if m:
            return m.group(1)
    for m in re.finditer(r"\b([0-9]{1,6})\b", block):
        if not re.match(r"20\d{2}", m.group(1)):
            return m.group(1)
    return ""

def _extract_delivery(block):
    for w in DELIVERY_WORDS:
        if re.search(rf"\b{re.escape(w)}\b", block, re.IGNORECASE):
            return w
    return ""

def _extract_status(block):
    for w in STATUS_WORDS:
        if re.search(rf"\b{w}\b", block, re.IGNORECASE):
            return w
    return ""

def _extract_creation_date(block):
    d = _safe_find(r"(\d{4}-\d{2}-\d{2})", block)
    if d:
        return d
    join = re.sub(r"\s+", "", block)
    d2 = _safe_find(r"(20\d{2}-\d{2}-\d{2})", join)
    return d2

def _extract_client(block):
    name = _safe_find(r"IDClient\s*Name\s*(.*?)\s*Phone", block, re.IGNORECASE | re.DOTALL)
    if name:
        name = re.sub(r"\s+", " ", name)
        return name.strip()
    m = re.search(r"\b([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+){0,2})\b", block)
    return m.group(1) if m else ""

def _extract_products(block):
    products = []
    lines = [l.strip() for l in block.splitlines() if l.strip()]
    idxs = [i for i, l in enumerate(lines) if re.search(r"Product\s+Color\s+Size\s+Qty", l, re.IGNORECASE)]
    for start in idxs:
        i = start + 1
        while i < len(lines):
            l = lines[i]
            if re.search(r"(Exported Order Report|Order\s+ID|IDClient|about:blank|\d{1,2}/\d{1,2}/\d{2,4})", l, re.IGNORECASE):
                break
            tokens = l.split()
            if len(tokens) < 3 or not re.match(r"^\d+$", tokens[-1]):
                i += 1
                continue
            qty = tokens[-1]
            size = tokens[-2]
            mid = tokens[:-2]
            prod_tokens, color_tokens = [], []
            switched = False
            for t in mid:
                if not switched and re.match(r"^[A-ZÀ-ÿ][\wÀ-ÿ'-]*$", t):
                    prod_tokens.append(t)
                else:
                    switched = True
                    color_tokens.append(t)
            if not prod_tokens:
                prod_tokens = mid[:2] if len(mid) >= 2 else mid[:1]
                color_tokens = mid[len(prod_tokens):]
            product_name = " ".join(prod_tokens) if prod_tokens else " ".join(mid)
            color = " ".join(color_tokens).strip()
            products.append({
                "Product": product_name.strip(),
                "Color": color,
                "Size": size,
                "Qty": int(qty)
            })
            i += 1
    return products

def parse_matches_to_df(raw_matches: str) -> pd.DataFrame:
    if not raw_matches or not raw_matches.strip():
        return pd.DataFrame()
    blocks = [b.strip() for b in raw_matches.split("\n\n---\n\n") if b.strip()]
    rows = []
    for b in blocks:
        order_id = _extract_order_id(b)
        status = _extract_status(b)
        total = _extract_total_near_status(b)
        date = _extract_creation_date(b)
        delivery = _extract_delivery(b)
        client = _extract_client(b)
        products = _extract_products(b)
        total_float = None
        if total:
            try:
                total_float = float(total.replace(",", "."))
            except:
                total_float = None
        rows.append({
            "Order ID": order_id,
            "Client Name": client,
            "Delivery": delivery,
            "Status": status,
            "Total Amount": total_float,
            "Creation Date": date,
            "Products": products
        })
    df = pd.DataFrame(rows)
    if not df.empty:
        df = df[~(df["Order ID"].eq("") & df["Products"].map(lambda x: len(x) == 0))]
        def _preview(ps):
            if not ps:
                return ""
            items = [f"{p.get('Product','')} ({p.get('Color','')}, {p.get('Size','')}) x{p.get('Qty','')}" for p in ps]
            return ", ".join(items[:3]) + (" …" if len(items) > 3 else "")
        df["Products Preview"] = df["Products"].map(_preview)
    return df.reset_index(drop=True)

# =======================
# MAIN FUNCTION
# =======================
def main():
    st.set_page_config(page_title="📦 Orders & Products PDF AI", page_icon="🤖", layout="wide")

    st.markdown("<h1 style='text-align:center;'>📦 AI-Powered Orders & Products Q&A</h1>", unsafe_allow_html=True)
    st.markdown("<p style='text-align:center;color:gray;'>Upload your exported orders PDF, process it, and ask detailed questions about sales, products, or customers.</p>", unsafe_allow_html=True)
    st.markdown("---")

    # SIDEBAR
    with st.sidebar:
        st.header("📂 Document Processing")
        pdf_docs = st.file_uploader("Upload exported orders PDF", type=["pdf"], accept_multiple_files=True)

        if st.button("📥 Process Document", use_container_width=True):
            if pdf_docs:
                with st.spinner("🔍 Reading & structuring orders..."):
                    order_blocks = extract_order_blocks(pdf_docs)
                    chunks = chunk_orders(order_blocks)
                    save_vector_store(chunks)
                    time.sleep(1)
                st.success(f"✅ Processed {len(order_blocks)} orders successfully!")
            else:
                st.error("Please upload at least one PDF.")

        # Reset / Erase Database
        if st.button("🗑️ Reset / Erase Database", use_container_width=True):
            if os.path.exists("vector_store_orders"):
                try:
                    shutil.rmtree("vector_store_orders")
                    st.success("✅ Database erased successfully! You can now upload new PDFs.")
                    for key in ["last_answer", "last_matches"]:
                        if key in st.session_state:
                            del st.session_state[key]
                except Exception as e:
                    st.error(f"❌ Failed to erase database: {e}")
            else:
                st.info("ℹ️ No database found to erase.")

        st.markdown("---")
        st.caption("💡 Example questions:")
        st.markdown(
            "**📦 Products-related:**\n"
            "- Products with zero stock\n"
            "- Total potential revenue for all products in stock\n"
            "- Top 5 most profitable products\n"
            "**🛒 Orders-related:**\n"
            "- Top 5 selling colors this month\n"
            "- Orders with more than 10 items\n"
            "- Total revenue for customer X"
        )

    # MAIN CONTENT
    query_col, answer_col = st.columns([2, 3])

    with query_col:
        st.subheader("💬 Ask a Question")
        user_question = st.text_input("Type your question here:")

        if st.button("🚀 Get Answer", use_container_width=True):
            if not os.path.exists("vector_store_orders"):
                st.error("Please upload and process a document first.")
            elif user_question.strip() == "":
                st.warning("Please type a question.")
            else:
                with st.spinner("🤔 Analyzing..."):
                    answer, matches = query_orders(user_question)
                    st.session_state["last_answer"] = answer
                    st.session_state["last_matches"] = matches

    with answer_col:
        st.subheader("📢 AI Answer")
        if "last_answer" in st.session_state:
            st.success(st.session_state["last_answer"])
        else:
            st.info("Your answer will appear here after you ask a question.")

        # Orders display
        if "last_matches" in st.session_state:
            df_orders = parse_matches_to_df(st.session_state["last_matches"])
            if not df_orders.empty:
                def _status_color(val):
                    if not isinstance(val, str):
                        return ""
                    v = val.lower()
                    if v == "pending": return "background-color: #fff3cd"
                    if v == "returned": return "background-color: #f8d7da"
                    if v == "completed": return "background-color: #d4edda"
                    if v == "cancelled": return "background-color: #f5c6cb"
                    if v == "processing": return "background-color: #d1ecf1"
                    return ""

                cols_to_show = ["Order ID", "Client Name", "Delivery", "Status", "Total Amount", "Creation Date", "Products Preview"]
                exist_cols = [c for c in cols_to_show if c in df_orders.columns]
                styled = df_orders[exist_cols].style.applymap(_status_color, subset=["Status"]) if "Status" in exist_cols else df_orders[exist_cols]

                with st.expander("📄 Matching Orders Summary", expanded=True):
                    st.dataframe(styled, use_container_width=True)

                st.markdown("### 🛍 Products per Order")
                for i, row in df_orders.iterrows():
                    prods = row.get("Products", [])
                    exp = st.expander(f"Order {row.get('Order ID', i)} Products", expanded=False)
                    if prods:
                        exp.dataframe(pd.DataFrame(prods, columns=["Product", "Color", "Size", "Qty"]))
                    else:
                        exp.markdown("_No products found_")
            else:
                st.info("No structured orders found in the matching excerpts.")

# ENTRY POINT
if __name__ == "__main__":
    main()
