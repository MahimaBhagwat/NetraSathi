import os
import json
from datetime import datetime
from fastapi import APIRouter, HTTPException
from services.audit_service import log_event, encrypt_answer
from services.evaluation_service import (
    save_answer_key,
    load_answer_key,
    evaluate_student_answers,
    evaluate_single          
)
from models.schemas import (
    AnswerKeyRequest,
    EvaluationRequest,
    SingleAnswerRequest    
)
from routers.haptic import vibrate_flag
from config.settings import RESULTS_DIR, ANSWER_KEYS_DIR

router = APIRouter(prefix="/evaluation", tags=["Evaluation"])


@router.post("/answer-key")
async def upload_answer_key(request: AnswerKeyRequest):
    """
    Admin uploads the correct answers for an exam.
    Must be done before any student submits answers.
    """
    if not request.answers:
        raise HTTPException(
            status_code=400,
            detail="Answer key cannot be empty"
        )

    path = save_answer_key(request.exam_id, request.answers)

    return {
        "message": f"Answer key saved for exam {request.exam_id}",
        "total_answers": len(request.answers),
        "saved_at": path
    }


@router.get("/answer-key/{exam_id}")
async def get_answer_key(exam_id: str):
    """Retrieve answer key for an exam."""
    answers = load_answer_key(exam_id)
    if answers is None:
        raise HTTPException(
            status_code=404,
            detail=f"No answer key found for exam {exam_id}"
        )
    return {
        "exam_id": exam_id,
        "total_answers": len(answers),
        "answers": answers
    }

@router.post("/evaluate/single")
async def evaluate_single_answer(request: SingleAnswerRequest):
    """
    Saves and evaluates one student answer at a time.
    Called after each question during the exam flow.
    """
    # Load answer key
    answers = load_answer_key(request.exam_id)
    if answers is None:
        raise HTTPException(
            status_code=404,
            detail=f"No answer key found for exam {request.exam_id}"
        )

    # Find the correct answer for this question
    correct = next(
        (a for a in answers if a.question_number == request.question_number),
        None
    )
    if correct is None:
        raise HTTPException(
            status_code=404,
            detail=f"No answer key entry for question {request.question_number}"
        )

    # Load or create results file
    results_path = os.path.join(RESULTS_DIR, f"{request.exam_id}.json")
    if os.path.exists(results_path):
        with open(results_path, "r") as f:
            results = json.load(f)
    else:
        results = {
            "exam_id": request.exam_id,
            "results": [],
            "submitted": False
        }

    # Evaluate based on question type
    evaluation = evaluate_single(
        student_answer=request.student_answer,
        correct_answer=correct.correct_answer,
        question_type=getattr(correct, 'question_type', 'descriptive'),  
        threshold=correct.similarity_threshold
    )

    entry = {
        "question_number":  request.question_number,
        "question_type":    getattr(correct, 'question_type', 'descriptive'),
        "student_answer":   request.student_answer,
        "correct_answer":   correct.correct_answer,
        "is_correct":       evaluation["is_correct"],
        "similarity_score": evaluation.get("similarity_score", None),
        "timestamp":        datetime.utcnow().isoformat()
    }

    # Remove existing entry for this question if re-answering
    results["results"] = [
        r for r in results["results"]
        if r["question_number"] != request.question_number
    ]
    results["results"].append(entry)

    log_event(request.exam_id, "ANSWER_SAVED", {
        "question_number": request.question_number,
        "question_type":   correct.question_type,
        "confidence":      evaluation.get("similarity_score"),
        "is_correct":      evaluation["is_correct"]
        # Note: we log metadata only, not the actual answer text for privacy
    })

    # Save back
    with open(results_path, "w") as f:
        json.dump(results, f, indent=2)
        
    # Trigger haptic — 2 buzzes = answer saved
    vibrate_flag["should_vibrate"] = True
    vibrate_flag["count"] = 2

    return {
        "message":          f"Answer saved for question {request.question_number}",
        "question_number":  request.question_number,
        "is_correct":       evaluation["is_correct"],
        "similarity_score": evaluation.get("similarity_score", None),
    }
    
@router.post("/evaluate")
async def evaluate_answers(request: EvaluationRequest):
    """
    Evaluates all student answers against the answer key.
    Returns score, correct/incorrect for each question.
    """
    if not request.student_answers:
        raise HTTPException(
            status_code=400,
            detail="No student answers provided"
        )

    try:
        result = evaluate_student_answers(
            request.exam_id,
            request.student_answers
        )
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))

    return result

@router.post("/submit/{exam_id}")
async def submit_exam(exam_id: str):
    """
    Finalizes and locks the exam.
    Generates a submission summary.
    """
    results_path = os.path.join(RESULTS_DIR, f"{exam_id}.json")

    if not os.path.exists(results_path):
        raise HTTPException(
            status_code=404,
            detail=f"No answers found for exam ID: {exam_id}"
        )

    with open(results_path, "r") as f:
        results = json.load(f)

    # Check if already submitted
    if results.get("submitted"):
        raise HTTPException(
            status_code=400,
            detail=f"Exam {exam_id} has already been submitted."
        )

    # ← FIXED: use "results" key instead of "answers"
    answers = results.get("results", [])
    answered = [a for a in answers if a.get("student_answer", "").strip() != ""]
    skipped = [a for a in answers if a.get("student_answer", "").strip() == ""]

    results["submitted"] = True
    results["submitted_at"] = datetime.utcnow().isoformat()
    results["summary"] = {
        "total_questions": len(answers),
        "answered": len(answered),
        "skipped": len(skipped),
    }

    with open(results_path, "w") as f:
        json.dump(results, f, indent=2)
        
    # Trigger haptic — 3 buzzes = exam submitted
    vibrate_flag["should_vibrate"] = True
    vibrate_flag["count"] = 3
        
    log_event(exam_id, "EXAM_SUBMITTED", {
        "submitted_at":    results["submitted_at"],
        "total_questions": results["summary"]["total_questions"],
        "answered":        results["summary"]["answered"],
        "skipped":         results["summary"]["skipped"]
    })

    return {
        "message": f"Exam {exam_id} submitted successfully.",
        "submitted_at": results["submitted_at"],
        "summary": results["summary"]
    }