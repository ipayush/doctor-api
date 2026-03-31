# main.py
from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from param import ChatRequest, build_prompt
from csv_store import load_csv, get_csv_as_text, is_loaded, get_info
from flask_api import model
import os

@asynccontextmanager
async def lifespan(app: FastAPI):
    csv_path = os.path.join(os.path.dirname(__file__), "data.csv")
    if os.path.exists(csv_path):
        with open(csv_path, "rb") as f:
            load_csv(f.read())
        print("✅ Default dataset loaded from data.csv")
    else:
        print("⚠️ No default data.csv found")
    yield

app = FastAPI(lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
def home():
    return {"message": "Medical Chatbot API running"}

@app.get("/status")
def status():
    info = get_info()
    return {"csv_loaded": is_loaded(), "info": info}

@app.post("/upload-csv")
async def upload_csv(file: UploadFile = File(...)):
    if not file.filename.endswith(".csv"):
        raise HTTPException(status_code=400, detail="Only CSV files are accepted")
    contents = await file.read()
    try:
        info = load_csv(contents)
        return {
            "success": True,
            "message": f"Loaded {info['rows']} rows",
            "columns": info["columns"],
            "source": "custom"          # ← tells frontend this is a user upload
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to parse CSV: {str(e)}")

@app.post("/chat")
def chat(request: ChatRequest):
    if not is_loaded():
        raise HTTPException(status_code=400, detail="No dataset loaded.")
    csv_text = get_csv_as_text(max_rows=120)
    prompt = build_prompt(request.question, csv_text)
    history_text = ""
    for turn in request.history[-6:]:
        role = "User" if turn["role"] == "user" else "Assistant"
        history_text += f"{role}: {turn['content']}\n"
    full_prompt = (history_text + f"User: {request.question}\n") if history_text else prompt
    try:
        response = model.generate_content(full_prompt if history_text else prompt)
        return {"response": response.text}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"LLM error: {str(e)}")