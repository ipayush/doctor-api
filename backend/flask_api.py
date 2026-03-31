# config.py
import google.generativeai as genai
import os
from dotenv import load_dotenv

load_dotenv()  # Load environment variables from .env file if present
api_key = os.environ.get("GEMINI_API_KEY")
print(api_key)
if not api_key:
    raise ValueError("GEMINI_API_KEY not set")

genai.configure(api_key=api_key)
model = genai.GenerativeModel("gemini-3.1-pro-preview")


