from fastapi import APIRouter, HTTPException
from services.classifier_service import classify_all_questions
from services.correction_service import (
    load_corrected_questions,
    save_corrected_questions
)

router = APIRouter(prefix="/classify", tags=["Classifier"])

@router.post("/{exam_id}")
async def classify_questions(exam_id: str):
    """
    Loads corrected questions for an exam,
    classifies each as MCQ or descriptive using BERT,
    saves the updated classification back to the same file.
    """
    # Load questions saved by admin in Phase 1
    questions, _ = load_corrected_questions(exam_id)

    if questions is None:
        raise HTTPException(
            status_code=404,
            detail=f"No questions found for exam ID: {exam_id}"
        )

    # Run BERT classification
    classified_questions = classify_all_questions(questions)

    # Save updated questions back to the corrected/ folder
    save_corrected_questions(exam_id, classified_questions)

    return {
        "exam_id": exam_id,
        "total_questions": len(classified_questions),
        "questions": classified_questions,
        "message": "Classification complete."
    }