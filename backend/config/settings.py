from dotenv import load_dotenv
import os

load_dotenv()

UPLOAD_DIR = os.getenv("UPLOAD_DIR", "uploads")
CORRECTED_DIR = os.getenv("CORRECTED_DIR", "corrected")
RESULTS_DIR = os.getenv("RESULTS_DIR", "results")       
ANSWER_KEYS_DIR = os.getenv("ANSWER_KEYS_DIR", "answer_keys")  
MAX_FILE_SIZE_MB = int(os.getenv("MAX_FILE_SIZE_MB", 10))
CONFIDENCE_THRESHOLD = float(os.getenv("CONFIDENCE_THRESHOLD", 0.80)) 
AUDIT_LOG_DIR = os.getenv("AUDIT_LOG_DIR", "audit_logs")
 

# Make sure ALL required directories exist on startup
os.makedirs(UPLOAD_DIR,      exist_ok=True)
os.makedirs(CORRECTED_DIR,   exist_ok=True)
os.makedirs(RESULTS_DIR,     exist_ok=True)
os.makedirs(ANSWER_KEYS_DIR, exist_ok=True)
os.makedirs(AUDIT_LOG_DIR, exist_ok=True)