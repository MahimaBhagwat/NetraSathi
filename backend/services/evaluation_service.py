import json
import os
import re
from datetime import datetime
from typing import List, Optional
from sentence_transformers import SentenceTransformer, util
from models.schemas import (
    ModelAnswer, StudentAnswer,
    EvaluationResult, ExamResult
)
from config.settings import CORRECTED_DIR

# ── Load BERT sentence transformer once at startup ───────────────────────────
print("Loading sentence transformer model for answer evaluation...")
sentence_model = SentenceTransformer("all-MiniLM-L6-v2")
print("Sentence transformer loaded successfully.")

def compute_similarity(student_answer: str, correct_answer: str) -> float:
    """
    Computes cosine similarity between two text strings using BERT embeddings.
    Returns a float between 0.0 and 1.0.
    """
    student_embedding = sentence_model.encode(
        student_answer, convert_to_tensor=True
    )
    correct_embedding = sentence_model.encode(
        correct_answer, convert_to_tensor=True
    )
    similarity = util.cos_sim(student_embedding, correct_embedding).item()
    return round(float(similarity), 4)

# Directory to store answer keys and results
ANSWER_KEY_DIR = "answer_keys"
RESULTS_DIR = "results"
os.makedirs(ANSWER_KEY_DIR, exist_ok=True)
os.makedirs(RESULTS_DIR, exist_ok=True)


# ── Answer Key Management ────────────────────────────────────────────────────
def save_answer_key(exam_id: str, answers: List[ModelAnswer]):
    """Save admin-provided answer key for an exam."""
    os.makedirs(ANSWER_KEY_DIR, exist_ok=True)
    data = {
        "exam_id": exam_id,
        "answers": [a.model_dump() for a in answers]
    }
    path = os.path.join(ANSWER_KEY_DIR, f"{exam_id}.json")
    with open(path, "w") as f:
        json.dump(data, f, indent=2)
    return path


def load_answer_key(exam_id: str) -> Optional[List[ModelAnswer]]:
    """Load answer key for an exam."""
    path = os.path.join(ANSWER_KEY_DIR, f"{exam_id}.json")
    if not os.path.exists(path):
        return None
    with open(path, "r") as f:
        data = json.load(f)
    return [ModelAnswer(**a) for a in data["answers"]]


# ── MCQ Evaluation ───────────────────────────────────────────────────────────
def normalize_mcq_answer(text: str) -> str:
    """
    Normalize spoken MCQ answer to a single letter.
    Handles: 'option b', 'b', 'answer is c', 'the answer is d' etc.
    """
    text = text.lower().strip()

    # Direct single letter
    if text in ["a", "b", "c", "d"]:
        return text

    # "option b" or "option is b"
    match = re.search(r'option\s+(?:is\s+)?([abcd])', text)
    if match:
        return match.group(1)

    # "answer is b" or "the answer is b"
    match = re.search(r'answer\s+(?:is\s+)?([abcd])', text)
    if match:
        return match.group(1)

    # "i think b" or "i choose b"
    match = re.search(r'\b([abcd])\b', text)
    if match:
        return match.group(1)

    return text  # return as-is if no pattern matched


def evaluate_mcq(
    student_answer: str,
    correct_answer: str
) -> dict:
    """Direct matching for MCQ after normalization."""
    normalized_student = normalize_mcq_answer(student_answer)
    normalized_correct = normalize_mcq_answer(correct_answer)

    is_correct = normalized_student == normalized_correct

    return {
        "is_correct": is_correct,
        "similarity_score": 1.0 if is_correct else 0.0,
        "normalized_student": normalized_student,
        "normalized_correct": normalized_correct
    }


# ── Descriptive Evaluation ───────────────────────────────────────────────────
def evaluate_descriptive(
    student_answer: str,
    correct_answer: str,
    threshold: float = 0.70
) -> dict:
    """
    BERT cosine similarity for descriptive answers.
    """
    similarity = compute_similarity(student_answer, correct_answer)
    is_correct = similarity >= threshold

    return {
        "is_correct":       is_correct,
        "similarity_score": similarity,
        "threshold_used":   threshold
    }


# ── Main Evaluation Function ─────────────────────────────────────────────────
def evaluate_single(
    student_answer: str,
    correct_answer: str,
    question_type: str,
    threshold: float = 0.65
) -> dict:
    """
    Evaluates a single student answer against the correct answer.
    """
    if question_type.upper() == "MCQ":
        # Normalize both answers
        student = student_answer.strip().lower().replace("option", "").strip()
        correct = correct_answer.strip().lower().replace("option", "").strip()
        is_correct = student == correct
        return {
            "is_correct":       is_correct,
            "similarity_score": 1.0 if is_correct else 0.0
        }
    else:
        similarity = compute_similarity(student_answer, correct_answer)
        return {
            "is_correct":       similarity >= threshold,
            "similarity_score": similarity
        }

def evaluate_student_answers(
    exam_id: str,
    student_answers: List[StudentAnswer]
) -> ExamResult:
    """
    Evaluates all student answers against the answer key.
    Returns complete exam result with score.
    """
    answer_key = load_answer_key(exam_id)
    if answer_key is None:
        raise ValueError(f"No answer key found for exam {exam_id}")

    # Build lookup dict for quick access
    key_lookup = {a.question_number: a for a in answer_key}

    results = []
    correct_count = 0

    for student_ans in student_answers:
        q_num = student_ans.question_number
        model_ans = key_lookup.get(q_num)

        # If no model answer exists for this question, skip
        if model_ans is None:
            print(f"[EVAL] No model answer for Q{q_num}, skipping.")
            continue

        timestamp = datetime.now().isoformat()

        if student_ans.question_type == "MCQ":
            eval_result = evaluate_mcq(
                student_ans.heard_text,
                model_ans.correct_answer
            )
        else:
            eval_result = evaluate_descriptive(
                student_ans.heard_text,
                model_ans.correct_answer,
                model_ans.similarity_threshold
            )

        is_correct = eval_result["is_correct"]
        if is_correct:
            correct_count += 1

        results.append(EvaluationResult(
            question_number=q_num,
            question_type=student_ans.question_type,
            student_answer=student_ans.heard_text,
            correct_answer=model_ans.correct_answer,
            is_correct=is_correct,
            similarity_score=eval_result.get("similarity_score"),
            timestamp=timestamp
        ))

        print(
            f"[EVAL] Q{q_num} [{student_ans.question_type}] "
            f"→ {'✓ CORRECT' if is_correct else '✗ WRONG'} "
            f"| student: '{student_ans.heard_text}' "
            f"| correct: '{model_ans.correct_answer}'"
        )

    total = len(results)
    score_pct = round((correct_count / total) * 100, 2) if total > 0 else 0.0

    exam_result = ExamResult(
        exam_id=exam_id,
        total_questions=total,
        correct_answers=correct_count,
        score_percentage=score_pct,
        results=results,
        submitted_at=datetime.now().isoformat()
    )

    # Save results to file
    save_results(exam_id, exam_result)

    return exam_result


def save_results(exam_id: str, result: ExamResult):
    """Save final exam results to JSON file."""
    os.makedirs(RESULTS_DIR, exist_ok=True)
    path = os.path.join(RESULTS_DIR, f"{exam_id}.json")
    with open(path, "w") as f:
        json.dump(result.model_dump(), f, indent=2)
    print(f"[EVAL] Results saved to {path}")