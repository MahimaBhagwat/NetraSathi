# Tesseract + PDF logic

import pytesseract
import fitz  # PyMuPDF
from PIL import Image
import io
from typing import List
from models.schemas import Question

TESS_LANG_MAP = {
        'en': 'eng',
        'hi': 'hin',
        'mr': 'mar',
    }

def extract_text_from_image(image_bytes: bytes, lang: str = 'en') -> str:
    print(f"[OCR] Using language: {lang}")  # ← add this
    tess_lang = TESS_LANG_MAP.get(lang, 'eng')
    print(f"[OCR] Tesseract lang code: {tess_lang}")  # ← and this
    image = Image.open(io.BytesIO(image_bytes))
    text = pytesseract.image_to_string(image, lang=tess_lang)
    return text.strip()

def extract_text_from_pdf(pdf_path: str, lang: str = 'en') -> str:
    """Extract text from PDF — handles both digital and scanned"""
    full_text = ""
    doc = fitz.open(pdf_path)

    for page in doc:
        # First try direct text extraction
        text = page.get_text()

        # If no text found, page is likely scanned — use OCR
        if not text.strip():
            print(f"Page {page.number} appears scanned, using OCR...")
            # Convert page to image
            pix = page.get_pixmap(dpi=300)
            img_bytes = pix.tobytes("png")
            image = Image.open(io.BytesIO(img_bytes))
            text = pytesseract.image_to_string(image, lang=TESS_LANG_MAP.get(lang, 'eng'))

        full_text += text + "\n"

    doc.close()
    return full_text.strip()

def parse_questions(raw_text: str) -> List[Question]:
    """
    Handles multiple exam paper formats:
    - Standard: 1. 2. 3.
    - Bracketed: 1) 2) 3)
    - Q format: Q1. Q2.
    - Section based: Section A, Section B
    - Sub-questions: (a) (b) (c)
    """
    import re
    raw_text = re.sub(r'(प्रश्न\s*[०-९\d]+)', r'\n\1', raw_text)
    raw_text = re.sub(r'(Question\s+\d+)', r'\n\1', raw_text, flags=re.IGNORECASE)

    lines = raw_text.split('\n')
    questions = []
    current_question = []
    question_number = 0

    # Pattern matches: 1. OR 1) OR Q1. OR Q.1 OR Question 1
    main_pattern = re.compile(
        r'^(?:Q\.?|Question\s*)?(\d+)[.)]\s+.+',
        re.IGNORECASE
    )
    
    # Pattern for Marathi/Hindi questions — प्रश्न १. or प्रश्न 1.
    marathi_pattern = re.compile(
        r'प्रश्न\s*[०-९\d]+[.)।]?',
        re.IGNORECASE
    )

    # Pattern for section headers
    section_pattern = re.compile(
        r'^Section\s+[A-Z]',
        re.IGNORECASE
    )

    # Pattern for sub-questions like (a) (b) (c)
    sub_pattern = re.compile(
        r'^\s*\([a-zA-Z]\)\s+.+'
    )

    def save_current_question():
        """Save accumulated lines as one question"""
        if current_question:
            text = ' '.join(current_question).strip()
            if len(text) > 10:  # ignore very short fragments
                questions.append(Question(
                    question_number=question_number,
                    question_text=text
                ))

    for line in lines:
        line = line.strip()

        # Skip empty lines and header info
        if not line:
            continue

        # Skip paper metadata lines
        skip_patterns = [
            'roll no', 'duration', 'maximum marks',
            'unique paper', 'name of the', 'semester',
            'write your', 'all questions'
        ]
        if any(skip.lower() in line.lower() for skip in skip_patterns):
            continue

        # Skip section headers but note them
        if section_pattern.match(line):
            save_current_question()
            current_question = []
            continue

        # New main question found
        if main_pattern.match(line):
            save_current_question()
            question_number += 1
            current_question = [line]
            
        elif marathi_pattern.search(line):
            save_current_question()
            question_number += 1
            current_question = [line]

        # Sub question (a), (b), (c) — treat as separate question
        elif sub_pattern.match(line) and question_number > 0:
            save_current_question()
            question_number += 1
            current_question = [line]

        # Continuation of current question
        elif current_question:
            current_question.append(line)

        # Text before any numbered question — could be instructions
        else:
            if len(line) > 20:  # only save if meaningful length
                question_number += 1
                current_question = [line]

    # Save the last question
    save_current_question()

    # If still nothing parsed, return whole text as one block
    # so admin can manually split it during review
    if not questions and raw_text.strip():
        questions.append(Question(
            question_number=1,
            question_text=raw_text.strip()
        ))

    return questions

