# Admin review endpoints

from fastapi import APIRouter, HTTPException
from services.correction_service import save_corrected_questions, load_corrected_questions
from models.schemas import CorrectionRequest, ExamSession

router = APIRouter(prefix="/admin", tags=["Admin"])

@router.post("/correct")
async def submit_corrections(request: CorrectionRequest):
    if not request.questions:
        raise HTTPException(status_code=400, detail="No questions provided")

    save_path = save_corrected_questions(
        request.exam_id,
        request.questions,
        request.exam_duration_minutes         
    )
    return {
        "message": f"Questions saved successfully for exam {request.exam_id}",
        "total_questions": len(request.questions),
        "exam_duration_minutes": request.exam_duration_minutes,
        "saved_at": save_path
    }

@router.get("/questions/{exam_id}", response_model=ExamSession)
async def get_corrected_questions(exam_id: str):
    questions, duration = load_corrected_questions(exam_id)    

    if questions is None:
        raise HTTPException(
            status_code=404,
            detail=f"No corrected questions found for exam ID: {exam_id}"
        )
    return {
        "exam_id": exam_id,
        "total_questions": len(questions),
        "exam_duration_minutes": duration,                     # ← include in response
        "questions": questions
    }