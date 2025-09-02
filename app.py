import streamlit as st
import os
import time
import shutil
import nest_asyncio
import speech_recognition as sr

# import the clean core functions
from backend.core import (
    extract_order_blocks,
    chunk_orders,
    save_vector_store,
    query_orders,
    reset_vector_store,
    vector_store_exists,
)

# Allow async in Streamlit
nest_asyncio.apply()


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
            if vector_store_exists():
                try:
                    reset_vector_store()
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

    st.markdown(
        """
        <h3 style='text-align: center;'>💬 Chat with JEANZ AI</h3>
        """,
        unsafe_allow_html=True
    )

    # Chat display
    chat_container = st.container()
    with chat_container:
        for msg in st.session_state.conversation:
            role_class = "user-msg" if msg["role"] == "user" else "ai-msg"
            st.markdown(f"<div class='{role_class} chat-bubble'>{msg['content']}</div>", unsafe_allow_html=True)

    # ---------- INPUT FIELD ----------
    cols = st.columns([5, 1, 1, 1])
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

        if vector_store_exists():
            answer = query_orders(user_question)
            st.session_state.conversation[-1]["content"] = answer
            st.rerun()
        else:
            st.error("Please upload and process a document first.")


# ENTRY POINT
if __name__ == "__main__":
    main()
