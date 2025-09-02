import os, re, shutil
from typing import Iterable, Union
from PyPDF2 import PdfReader
from langchain.text_splitter import RecursiveCharacterTextSplitter
from langchain_google_genai import GoogleGenerativeAIEmbeddings, ChatGoogleGenerativeAI
from langchain_community.vectorstores import FAISS
from langchain.prompts import PromptTemplate
from langchain.chains import LLMChain
from dotenv import load_dotenv
import google.generativeai as genai

# ---------- config ----------
load_dotenv()
genai.configure(api_key=os.getenv("GOOGLE_API_KEY"))

DEFAULT_STORE_DIR = os.path.join("data", "vector_store_orders")

# ---------- pdf → text blocks ----------
def extract_order_blocks(pdf_sources: Iterable[Union[str, bytes, object]]):
    """
    Accepts a list of Streamlit UploadedFile, file paths, or file-like objects.
    Returns a list of 'order blocks' strings.
    """
    all_blocks = []
    for src in pdf_sources:
        reader = PdfReader(src)  # PdfReader accepts path or file-like
        text = "\n".join(page.extract_text() for page in reader.pages if page.extract_text())

        # Try to split on "Order ID"
        order_blocks = re.split(r"(Order\s*ID\s*:\s*\d+)", text, flags=re.IGNORECASE)
        if len(order_blocks) > 1:
            combined = [order_blocks[i] + order_blocks[i+1] for i in range(1, len(order_blocks), 2)]
            all_blocks.extend(combined)
        else:
            all_blocks.append(text)
    return all_blocks


def chunk_orders(order_blocks, chunk_size=3000, chunk_overlap=200):
    splitter = RecursiveCharacterTextSplitter(chunk_size=chunk_size, chunk_overlap=chunk_overlap)
    return [chunk for block in order_blocks for chunk in splitter.split_text(block)]


# ---------- vector store ----------
def save_vector_store(chunks, store_dir: str = DEFAULT_STORE_DIR):
    os.makedirs(store_dir, exist_ok=True)
    embeddings = GoogleGenerativeAIEmbeddings(model="models/embedding-001")
    FAISS.from_texts(chunks, embedding=embeddings).save_local(store_dir)


def reset_vector_store(store_dir: str = DEFAULT_STORE_DIR):
    if os.path.exists(store_dir):
        shutil.rmtree(store_dir)


# ---------- prompt generator (Model 1) ----------
def generate_dynamic_prompt(user_question: str, context: str) -> str:
    """
    Uses AI to generate a tailored prompt template for the second model.
    Always returns ONLY the template between ---BEGIN PROMPT--- and ---END PROMPT---.
    """
    system_prompt = """
    You are a Prompt Engineer AI.
    Your ONLY job: generate a clear prompt template for another AI model.

    ❌ Do NOT answer the question.
    ✅ ONLY return a prompt template.

    Steps:
    1. Detect the type of user question: 
    - Order listing
    - Product listing
    - Analytical/Forecast
    - Suggestions/Enhancements
    2. Based on the type, generate the BEST template style:
    - For *order listing*: use dashboard-like layout with emojis, structured fields (ID, client, product, total, status).
    - For *product listing*: show grouped by category/genre, highlight sizes, colors, stock levels. Use color swatches or emojis.
    - For *analytical/forecast*: present insights as bullet points, charts if possible, highlight trends (↑ increase, ↓ decrease).
    - For *suggestions/enhancements*: answer in numbered actionable steps, professional yet friendly tone.
    3. Always include:
    - A short **starting sentence** to introduce the answer.
    - A concise **conclusion sentence** to wrap it up.
    4. Always wrap output in markers:
    ---BEGIN PROMPT---
    [template]
    ---END PROMPT---
    """


    model = ChatGoogleGenerativeAI(model="gemini-2.0-flash")
    prompt = PromptTemplate(
        template=system_prompt + "\n\nContext:\n{context}\n\nQuestion:\n{question}",
        input_variables=["context", "question"]
    )
    chain = LLMChain(llm=model, prompt=prompt)

    response = chain.run({"context": context, "question": user_question})

    # Extract between markers
    match = re.search(r"---BEGIN PROMPT---(.*?)---END PROMPT---", response, re.S)
    return match.group(1).strip() if match else response.strip()


# ---------- answer generator (Model 2) ----------
def answer_with_generated_prompt(user_question: str, context: str, dynamic_prompt: str) -> str:
    """
    Uses the dynamic prompt from model 1 to guide model 2.
    """
    model = ChatGoogleGenerativeAI(model="gemini-2.0-flash")
    prompt = PromptTemplate(
        template=dynamic_prompt + "\n\nContext:\n{context}\n\nQuestion:\n{question}",
        input_variables=["context", "question"]
    )
    chain = LLMChain(llm=model, prompt=prompt)

    return chain.run({"context": context, "question": user_question})


# ---------- main entry ----------
def query_orders(user_question: str, store_dir: str = DEFAULT_STORE_DIR, k: int = 5) -> str:
    embeddings = GoogleGenerativeAIEmbeddings(model="models/embedding-001")
    db = FAISS.load_local(store_dir, embeddings, allow_dangerous_deserialization=True)
    docs = db.similarity_search(user_question, k=k)
    context = "\n".join(d.page_content for d in docs)

    # Step 1: Generate the best prompt
    dynamic_prompt = generate_dynamic_prompt(user_question, context)

    # Step 2: Use that prompt to get the final answer
    return answer_with_generated_prompt(user_question, context, dynamic_prompt)


def vector_store_exists(store_dir: str = DEFAULT_STORE_DIR) -> bool:
    return os.path.exists(store_dir)
