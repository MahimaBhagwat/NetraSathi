# File save/delete helpers

import os
import uuid
from config.settings import UPLOAD_DIR

def save_uploaded_file(file_bytes: bytes, filename: str) -> str:
    """Save uploaded file and return its path"""
    exam_id = str(uuid.uuid4())[:8]  # short unique ID
    ext = filename.split(".")[-1]
    save_path = os.path.join(UPLOAD_DIR, f"{exam_id}.{ext}")

    with open(save_path, "wb") as f:
        f.write(file_bytes)

    return exam_id, save_path

def delete_file(file_path: str):
    """Clean up temp files after processing"""
    if os.path.exists(file_path):
        os.remove(file_path)