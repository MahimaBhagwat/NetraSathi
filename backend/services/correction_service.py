# Admin correction logic

import json
import os
from typing import List
from models.schemas import Question
from config.settings import CORRECTED_DIR

def save_corrected_questions(exam_id: str, questions: List[Question], duration_minutes: int = 180):
    data = {
        "exam_id": exam_id,
        "exam_duration_minutes": duration_minutes,    # ← NEW
        "questions": [q.model_dump() for q in questions]
    }
    save_path = os.path.join(CORRECTED_DIR, f"{exam_id}.json")
    with open(save_path, "w") as f:
        json.dump(data, f, indent=2)
    return save_path

def load_corrected_questions(exam_id: str):
    file_path = os.path.join(CORRECTED_DIR, f"{exam_id}.json")
    if not os.path.exists(file_path):
        return None, None                             # ← returns duration too now
    with open(file_path, "r") as f:
        data = json.load(f)
    questions = [Question(**q) for q in data["questions"]]
    duration = data.get("exam_duration_minutes", 180)
    return questions, duration