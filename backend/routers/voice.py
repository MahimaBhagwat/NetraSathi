from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional
from services.voice_service import speak, listen, ask_question_and_listen
from services.correction_service import load_corrected_questions
from services.ocr_service import parse_questions, classify_all_questions

router = APIRouter(prefix="/voice", tags=["Voice"])


class SpeakRequest(BaseModel):
    text: str
    lang: str = "en"


class ListenRequest(BaseModel):
    timeout_seconds: Optional[int] = 25 
    lang: str = "en"


@router.post("/speak")
async def speak_text(request: SpeakRequest):
    """
    Reads any given text aloud.
    Used to read questions to the student.
    """
    if not request.text.strip():
        raise HTTPException(status_code=400, detail="Text cannot be empty")

    speak(request.text, lang=request.lang)
    return {"message": "Spoken successfully", "text": request.text, "lang": request.lang}


@router.post("/listen")
async def listen_for_answer(request: ListenRequest = ListenRequest()):
    """
    Listens for student speech.
    Accepts optional timeout_seconds — defaults to 25.
    """
    result = listen(timeout_seconds=request.timeout_seconds, lang=request.lang )   # ← pass to service
    return {
        "heard_text": result["text"],
        "confidence": result["confidence"],
        "confidence_passed": result["confidence"] >= 0.50,
        "retry_needed": result["confidence"] < 0.50,
        "lang": request.lang
    }


@router.post("/ask/{exam_id}/{question_number}")
async def ask_question(exam_id: str, question_number: int, lang: str = "en"):
    """
    Reads a specific question aloud and listens for the answer.
    Full single-question flow.
    """
    questions, _ = load_corrected_questions(exam_id)           # ← unpack tuple (we updated this in Step 1)

    if questions is None:
        raise HTTPException(
            status_code=404,
            detail=f"Exam {exam_id} not found"
        )

    question = next(
        (q for q in questions if q.question_number == question_number),
        None
    )

    if question is None:
        raise HTTPException(
            status_code=404,
            detail=f"Question {question_number} not found in exam {exam_id}"
        )

    result = ask_question_and_listen(question.question_text, lang=lang)

    return {
        "exam_id": exam_id,
        "question_number": question_number,
        "question_text": question.question_text,
        "question_type": question.question_type,
        **result
    }
    
@router.post("/dictate-questions")
async def dictate_questions(lang: str = "en"):    
    """
    Admin speaks questions out loud.
    System transcribes and parses into question list.
    """
    result = listen(timeout_seconds=60, lang=lang) # longer timeout for multiple questions
    
    if not result["text"].strip():
        raise HTTPException(status_code=422, detail="No speech detected. Please try again.")
    
    
    raw_text = result["text"]
    questions = parse_questions(raw_text)
    questions = classify_all_questions(questions)
    
    import uuid
    exam_id = str(uuid.uuid4())[:8]
    
    return {
        "exam_id": exam_id,
        "raw_text": raw_text,
        "questions": questions,
        "message": f"Captured {len(questions)} question(s) from speech."
    }