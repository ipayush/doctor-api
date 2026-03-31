from http import client
from flask import app
from flask_api import SymptomRequest
from param import build_prompt
from flask_api import model

@app.post("/analyze")
def analyze_symptoms(request: SymptomRequest):
    prompt = build_prompt(request)
    response = model.generate_content(prompt)
    # response = client.chat.completions.create(
    #     model="gpt-4o-mini",
    #     messages=[
    #         {"role": "system", "content": "You are a safe medical assistant."},
    #         {"role": "user", "content": prompt}
    #     ]
    # )

    return {
        "response": response.text
    }