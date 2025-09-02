from fastapi import FastAPI, UploadFile, File, Form
from fastapi.middleware.cors import CORSMiddleware
from .core import (
    extract_order_blocks,
    chunk_orders,
    save_vector_store,
    query_orders,
    reset_vector_store,
    vector_store_exists,
)
import shutil
import os
import tempfile

app = FastAPI()

# Allow CORS (so React/Angular can call it easily later)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # in production, restrict this!
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def home():
    return {"message": "JEANZ AI Backend is running 🚀"}


@app.post("/process")
async def process_pdf(file: UploadFile = File(...)):
    """Upload and process a PDF to update the vector store"""
    try:
        # save temp file
        with tempfile.NamedTemporaryFile(delete=False, suffix=".pdf") as tmp:
            shutil.copyfileobj(file.file, tmp)
            tmp_path = tmp.name

        # process
        order_blocks = extract_order_blocks([tmp_path])
        chunks = chunk_orders(order_blocks)
        save_vector_store(chunks)
        

        return {"status": "success", "orders": len(order_blocks)}

    except Exception as e:
        return {"status": "error", "message": str(e)}


@app.post("/ask")
async def ask_question(question: str = Form(...)):
    """Ask a question to the AI based on processed documents"""
    if not vector_store_exists():
        return {"status": "error", "message": "No database found. Please upload a PDF first."}

    try:
        answer = query_orders(question)
        return {"status": "success", "answer": answer}
    except Exception as e:
        return {"status": "error", "message": str(e)}


@app.post("/reset")
async def reset():
    """Erase the current vector store"""
    try:
        reset_vector_store()
        return {"status": "success", "message": "Database erased."}
    except Exception as e:
        return {"status": "error", "message": str(e)}
