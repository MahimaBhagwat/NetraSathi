import os
import json
from datetime import datetime
from config.settings import AUDIT_LOG_DIR
import base64
import hashlib
from cryptography.fernet import Fernet

def log_event(exam_id: str, event_type: str, details: dict = {}):
    """
    Logs every significant exam event to a timestamped audit file.
    Called at key points — exam start, each answer, submission.
    """
    os.makedirs(AUDIT_LOG_DIR, exist_ok=True)

    log_path = os.path.join(AUDIT_LOG_DIR, f"{exam_id}_audit.json")

    # Load existing log or create new one
    if os.path.exists(log_path):
        with open(log_path, "r") as f:
            audit = json.load(f)
    else:
        audit = {
            "exam_id":   exam_id,
            "events":    [],
            "created_at": datetime.utcnow().isoformat()
        }

    # Append new event
    audit["events"].append({
        "event_type": event_type,
        "timestamp":  datetime.utcnow().isoformat(),
        "details":    details
    })

    with open(log_path, "w") as f:
        json.dump(audit, f, indent=2)
        

def get_encryption_key() -> bytes:
    """
    Derives a consistent Fernet key from a secret passphrase.
    Uses SHA-256 to create a 32-byte key, then base64 encodes it.
    """
    # Always set ENCRYPTION_SECRET in production .env
    secret = os.getenv("ENCRYPTION_SECRET", "netrasathi-default-secret-change-in-prod")
    key = hashlib.sha256(secret.encode()).digest()
    return base64.urlsafe_b64encode(key)

def encrypt_answer(text: str) -> str:
    """Encrypts a student answer string. Returns encrypted string."""
    if not text:
        return text
    f = Fernet(get_encryption_key())
    return f.encrypt(text.encode()).decode()

def decrypt_answer(encrypted_text: str) -> str:
    """Decrypts an encrypted answer string. Returns original text."""
    if not encrypted_text:
        return encrypted_text
    f = Fernet(get_encryption_key())
    return f.decrypt(encrypted_text.encode()).decode()