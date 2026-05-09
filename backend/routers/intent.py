from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from services.intent_service import detect_intent

router = APIRouter(prefix="/intent", tags=["Intent"])


class IntentRequest(BaseModel):
    text: str
    current_question: int = 1      # context — helps with ambiguous commands
    total_questions: int = 10      # context — helps validate GO_TO_QUESTION


@router.post("/detect")
async def detect_voice_intent(request: IntentRequest):
    """
    Detects intent from a spoken command (STT output).
    Returns structured JSON with intent, parameters, and confidence.
    """
    if not request.text.strip():
        raise HTTPException(
            status_code=400,
            detail="Text input cannot be empty"
        )

    result = detect_intent(request.text)

    # Validate GO_TO_QUESTION number is within exam range
    if (
        result["intent"] == "GO_TO_QUESTION"
        and result.get("question_id") is not None
    ):
        q_id = result["question_id"]
        if q_id < 1 or q_id > request.total_questions:
            result["intent"] = "INVALID"
            result["error"] = (
                f"Question {q_id} doesn't exist. "
                f"This exam has {request.total_questions} questions."
            )

    # Add context to response
    result["input_text"] = request.text
    result["current_question"] = request.current_question

    return result