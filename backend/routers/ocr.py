import os
from services.classifier_service import classify_all_questions
from fastapi import APIRouter, UploadFile, File, HTTPException, Form
from services.ocr_service import (
    extract_text_from_image,
    extract_text_from_pdf,
    parse_questions
)
from utils.file_handler import save_uploaded_file, delete_file
from models.schemas import OCRResponse
import cv2
import numpy as np

router = APIRouter(prefix="/ocr", tags=["OCR"])

ALLOWED_TYPES = ["image/jpeg", "image/png", "application/pdf"]

@router.post("/upload", response_model=OCRResponse)
async def upload_exam_paper(file: UploadFile = File(...), lang: str = Form(default="en")):
    """
    Upload exam paper as image or PDF.
    Returns extracted text and parsed questions for admin review.
    """
    # Validate file type
    if file.content_type not in ALLOWED_TYPES:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid file type. Allowed: JPEG, PNG, PDF"
        )

    file_bytes = await file.read()

    # Validate file size
    max_bytes = 10 * 1024 * 1024  # 10MB
    if len(file_bytes) > max_bytes:
        raise HTTPException(
            status_code=400,
            detail="File too large. Maximum size is 10MB"
        )

    # Save file temporarily
    exam_id, file_path = save_uploaded_file(file_bytes, file.filename)


    try:
        # Extract text based on file type
        if file.content_type == "application/pdf":
            raw_text = extract_text_from_pdf(file_path, lang=lang)
        else:
            raw_text = extract_text_from_image(file_bytes, lang=lang)

        if not raw_text:
            raise HTTPException(
                status_code=422,
                detail="Could not extract text. Try PDF upload or voice input mode."
            )

        # Parse into individual questions
        questions = parse_questions(raw_text)

        # Auto-classify before sending to admin
        questions = classify_all_questions(questions)

        return OCRResponse(
            exam_id=exam_id,
            raw_text=raw_text,
            questions=questions,
            message=f"Successfully extracted {len(questions)} question(s). Please review."
        )

    finally:
        # Always clean up temp file
        delete_file(file_path)
        

@router.post("/capture")
async def capture_from_webcam(lang: str = "en"):
    import cv2
    import numpy as np
    import time
    import uuid

    cap = cv2.VideoCapture(0)

    if not cap.isOpened():
        raise HTTPException(status_code=500, detail="Webcam not found.")

    # Set higher resolution
    cap.set(cv2.CAP_PROP_FRAME_WIDTH,  1280)
    cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 720)

    # Warm up camera — first few frames are dark
    for _ in range(10):
        cap.read()
        time.sleep(0.05)

    ret, frame = cap.read()
    cap.release()

    if not ret:
        raise HTTPException(status_code=500, detail="Failed to capture image.")

    # ── Image preprocessing for better OCR ──────────────────────────────────

    # 1. Convert to grayscale
    gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)

    # 2. Increase contrast using CLAHE
    clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
    gray  = clahe.apply(gray)

    # 3. Denoise
    gray = cv2.fastNlMeansDenoising(gray, h=10)

    # 4. Sharpen
    kernel = np.array([[0, -1, 0], [-1, 5, -1], [0, -1, 0]])
    gray   = cv2.filter2D(gray, -1, kernel)

    # 5. Adaptive threshold — handles uneven lighting
    processed = cv2.adaptiveThreshold(
        gray, 255,
        cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
        cv2.THRESH_BINARY,
        31, 10
    )

    # ── Save debug image so you can see what OCR is working with ────────────
    os.makedirs("debug", exist_ok=True)
    cv2.imwrite("debug/last_capture.png", processed)

    # ── Run OCR ──────────────────────────────────────────────────────────────
    _, buffer   = cv2.imencode('.png', processed)
    image_bytes = buffer.tobytes()
    raw_text    = extract_text_from_image(image_bytes, lang=lang)

    # If processed image fails, try original as fallback
    if not raw_text.strip():
        _, buffer   = cv2.imencode('.png', frame)
        image_bytes = buffer.tobytes()
        raw_text    = extract_text_from_image(image_bytes, lang=lang)

    if not raw_text.strip():
        raise HTTPException(
            status_code=422,
            detail="No text detected. Check lighting and position — paper should be flat, well-lit, and fill the camera frame."
        )

    exam_id   = str(uuid.uuid4())[:8]
    questions = parse_questions(raw_text)
    questions = classify_all_questions(questions)

    return OCRResponse(
        exam_id=exam_id,
        raw_text=raw_text,
        questions=questions,
        message=f"Captured {len(questions)} question(s) successfully."
    )