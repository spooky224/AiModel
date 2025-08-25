import streamlit as st
import os
import time
import re
import shutil
import tempfile
import numpy as np
from PyPDF2 import PdfReader
from langchain.text_splitter import RecursiveCharacterTextSplitter
from langchain_google_genai import GoogleGenerativeAIEmbeddings, ChatGoogleGenerativeAI
from langchain_community.vectorstores import FAISS
from langchain.prompts import PromptTemplate
from langchain.chains.question_answering import load_qa_chain
from dotenv import load_dotenv
import google.generativeai as genai
import nest_asyncio
import speech_recognition as sr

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
    Make the answer user-friendly and well-structured.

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
    return response["output_text"]

# =======================
# MAIN FUNCTION
# =======================
def main():
    st.set_page_config(
        page_title="AI | JEANZ",
        page_icon="assets/logoJEANZ.png",
        layout="wide"
    )

    # Logo & style
    st.markdown("""
        <style>
            img[alt="JEANZ Logo"] { filter: brightness(0) invert(1); }
            .chat-bubble { border-radius: 18px; padding: 12px 16px; margin: 6px 0; max-width: 75%; word-wrap: break-word; font-size: 15px; line-height: 1.5; box-shadow: 0 1px 3px rgba(0,0,0,0.08); }
            .user-msg { margin-left: auto; text-align: right; color: white; background: #2563eb; }
            .ai-msg { margin-right: auto; text-align: left; color: #111827; background: #f3f4f6; border: 1px solid #e5e7eb; }
        </style>
    """, unsafe_allow_html=True)

    st.markdown("<h1>JEANZ™ AI Orders & Products Analysis</h1>", unsafe_allow_html=True)
    st.caption("Upload PDFs, process them, and ask questions about sales, products, or customers.")
    st.markdown("---")

    # ---- SIDEBAR ----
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

        if st.button("🗑️ Reset / Erase Database", use_container_width=True):
            if os.path.exists("vector_store_orders"):
                try:
                    shutil.rmtree("vector_store_orders")
                    st.success("✅ Database erased successfully!")
                    st.session_state.conversation = []
                except Exception as e:
                    st.error(f"❌ Failed to erase database: {e}")
            else:
                st.info("ℹ️ No database found to erase.")

        st.markdown("---")
        st.caption("💡 Example questions:")
        st.markdown(
            "- Top 5 selling colors this month\n"
            "- Orders with more than 10 items\n"
            "- Total revenue for customer X\n"
            "- Products with zero stock\n"
            "- Most profitable products"
        )

    # ---- CHAT SYSTEM ----
    if "conversation" not in st.session_state:
        st.session_state.conversation = []

    st.subheader("💬 Chat with JEANZ AI")

    # Chat display
    chat_container = st.container()
    with chat_container:
        for msg in st.session_state.conversation:
            role_class = "user-msg" if msg["role"]=="user" else "ai-msg"
            st.markdown(f"<div class='{role_class} chat-bubble'>{msg['content']}</div>", unsafe_allow_html=True)

    
    # # ---------- VOICE INPUT ----------
    # if st.button(" 🎤 Speak your question"):
    #     recognizer = sr.Recognizer()
    #     with sr.Microphone() as source:
    #         st.info("Recording... Speak now!")
    #         audio = recognizer.listen(source, phrase_time_limit=5)
    #     try:
    #         text = recognizer.recognize_google(audio)
    #         st.session_state.chat_input_value = text
    #         st.success(f"🎤 Transcribed: {text}")
    #     except Exception as e:
    #         st.error(f"Could not transcribe audio: {e}")
            
    # ---------- INPUT FIELD ----------
    cols = st.columns([5,1,1,1])
    if "chat_input_value" not in st.session_state:
        st.session_state.chat_input_value = ""

    user_question = cols[0].text_input(
        "Type your question here:",
        value=st.session_state.chat_input_value,
        key="chat_input",
        label_visibility="collapsed",
        placeholder="Ask about orders, products, or customers..."
    )


    # ---------- DYNAMIC SUGGESTIONS ----------
    dynamic_suggestions = [
        "Top 5 selling colors this month",
        "Orders with more than 10 items",
        "Total revenue for customer X",
        "Products with zero stock",
        "Most profitable products"
    ]
    if st.session_state.chat_input_value:
        for suggestion in dynamic_suggestions:
            if suggestion.lower().startswith(st.session_state.chat_input_value.lower()):
                if st.button(suggestion, key=f"suggestion_{suggestion}", use_container_width=True):
                    st.session_state.chat_input_value = suggestion
                    st.rerun()

    # ---------- SEND / CLEAR ----------
    voice_pressed = cols[1].button("🎤", use_container_width=True)
    send_pressed = cols[2].button("✈️", use_container_width=True)
    clear_pressed = cols[3].button("❌", use_container_width=True)

    if voice_pressed:
            recognizer = sr.Recognizer()
            with sr.Microphone() as source:
                st.info("Recording... Speak now!")
                audio = recognizer.listen(source, phrase_time_limit=5)
            try:
                text = recognizer.recognize_google(audio)
                st.session_state.chat_input_value = text
                st.success(f"🎤 Transcribed: {text}")
            except Exception as e:
                st.error(f"Could not transcribe audio: {e}")
    if clear_pressed:
        st.session_state.chat_input_value = ""

    if send_pressed and user_question.strip():
        st.session_state.conversation.append({"role": "user", "content": user_question})
        st.session_state.conversation.append({"role": "ai", "content": "🤔 Thinking..."})
        st.session_state.chat_input_value = ""

        if os.path.exists("vector_store_orders"):
            answer = query_orders(user_question)
            st.session_state.conversation[-1]["content"] = answer
            st.rerun()
        else:
            st.error("Please upload and process a document first.")

# ENTRY POINT
if __name__ == "__main__":
    main()
