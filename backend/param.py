# param.py
from pydantic import BaseModel

class ChatRequest(BaseModel):
    question: str
    history: list[dict] = []  # [{"role": "user"|"assistant", "content": "..."}]


def build_prompt(question: str, csv_text: str) -> str:
    return f"""You are a medical knowledge assistant. You have access to a medical dataset provided below.

Use this dataset as your PRIMARY source of information to answer the user's question.
If the dataset contains relevant rows, cite them in your answer.
If the dataset doesn't cover the question, supplement with general medical knowledge and say so.

=== MEDICAL DATASET ===
{csv_text}
=== END OF DATASET ===

User question: {question}

Answer in a clear, structured way. Use bullet points or sections where helpful.
Always end with: "⚠️ Consult a licensed doctor for personal medical advice."
"""