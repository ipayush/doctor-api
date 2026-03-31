# csv_store.py
import pandas as pd
import io

_dataframe: pd.DataFrame | None = None

def load_csv(file_bytes: bytes) -> dict:
    global _dataframe
    df = pd.read_csv(io.BytesIO(file_bytes))
    df.columns = df.columns.str.strip()
    _dataframe = df
    return {
        "rows": len(df),
        "columns": df.columns.tolist(),
    }

def get_csv_as_text(max_rows: int = 100) -> str:
    """Serialize CSV rows as readable text for LLM context."""
    if _dataframe is None:
        return ""
    df = _dataframe.head(max_rows)
    lines = []
    for i, row in df.iterrows():
        parts = [f"{col}: {val}" for col, val in row.items() if pd.notna(val)]
        lines.append(f"[Row {i+1}] " + " | ".join(parts))
    return "\n".join(lines)

def get_csv_summary() -> str:
    """Column names + first 2 rows as a header hint for the LLM."""
    if _dataframe is None:
        return ""
    return _dataframe.head(2).to_string(index=False)

def is_loaded() -> bool:
    return _dataframe is not None

def get_info() -> dict:
    if _dataframe is None:
        return {}
    return {"rows": len(_dataframe), "columns": _dataframe.columns.tolist()}