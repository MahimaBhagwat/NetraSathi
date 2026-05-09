# Request/Response models

from pydantic import BaseModel
from typing import List, Optional

class Question(BaseModel):
    question_number: int
    question_text: str
    question_type: str = "unknown"

class CorrectionRequest(BaseModel):
    exam_id: str
    questions: List[Question]
    exam_duration_minutes: int = 180

class OCRResponse(BaseModel):
    exam_id: str
    raw_text: str
    questions: List[Question]
    message: str
    
class ExamSession(BaseModel):                # ← NEW — returned when exam starts
    exam_id: str
    total_questions: int
    exam_duration_minutes: int
    questions: List[Question]

# ── NEW SCHEMAS FOR PHASE 4 ──────────────────────────────────────────────────

class ModelAnswer(BaseModel):
    question_number: int
    correct_answer: str
    similarity_threshold: float = 0.70  
    question_type: str = "descriptive"
    
class AnswerKeyRequest(BaseModel):
    exam_id: str
    answers: List[ModelAnswer]

class StudentAnswer(BaseModel):
    question_number: int
    heard_text: str        # what STT captured
    question_type: str     # MCQ or descriptive
    
class SingleAnswerRequest(BaseModel):
    exam_id:         str
    question_number: int
    student_answer:  str
    question_type:   str = "descriptive"

class EvaluationRequest(BaseModel):
    exam_id: str
    student_answers: List[StudentAnswer]

class EvaluationResult(BaseModel):
    question_number: int
    question_type: str
    student_answer: str
    correct_answer: str
    is_correct: bool
    similarity_score: Optional[float] = None   # only for descriptive
    timestamp: str

class ExamResult(BaseModel):
    exam_id: str
    total_questions: int
    correct_answers: int
    score_percentage: float
    results: List[EvaluationResult]
    submitted_at: str