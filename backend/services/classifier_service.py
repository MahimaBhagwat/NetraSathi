from transformers import pipeline
from models.schemas import Question
from typing import List
import re

print("Loading BERT classifier model...")
classifier = pipeline(
    "zero-shot-classification",
    model="facebook/bart-large-mnli"
)
print("BERT classifier loaded successfully.")

CANDIDATE_LABELS = ["multiple choice question", "descriptive question"]


def rule_based_classify(text: str) -> str | None:
    """
    Fast rule-based classifier.
    Returns 'MCQ' or 'descriptive' if pattern is clear.
    Returns None if ambiguous — let BERT decide.
    """
    text_lower = text.lower()

    # Strong MCQ signals
    mcq_patterns = [
        r'\(a\)|\(b\)|\(c\)|\(d\)',          # (a) (b) (c) (d)
        r'\[a\]|\[b\]|\[c\]|\[d\]',          # [a] [b] [c] [d]
        r'\ba\)|\bb\)|\bc\)|\bd\)',           # a) b) c) d)
        r'option\s+[abcd]',                   # Option A / Option B
        r'choose\s+the\s+correct',            # Choose the correct
        r'which\s+of\s+the\s+following',      # Which of the following
        r'true\s+or\s+false',                 # True or False
        r'fill\s+in\s+the\s+blank',           # Fill in the blank
        r'select\s+the',                      # Select the
        r'tick\s+the\s+correct',              # Tick the correct
    ]

    # Strong descriptive signals
    descriptive_patterns = [
        r'^explain\b',       # Explain...
        r'^describe\b',      # Describe...
        r'^discuss\b',       # Discuss...
        r'^define\b',        # Define...
        r'^write\s+a',       # Write a...
        r'^what\s+is\b',     # What is... (open ended)
        r'^how\s+does\b',    # How does...
        r'^why\s+is\b',      # Why is...
        r'^compare\b',       # Compare...
        r'^differentiate\b', # Differentiate...
        r'^list\s+and\s+explain', # List and explain
        r'^with\s+the\s+help',    # With the help of...
    ]

    for pattern in mcq_patterns:
        if re.search(pattern, text_lower):
            return "MCQ"

    for pattern in descriptive_patterns:
        if re.search(pattern, text_lower):
            return "descriptive"

    return None  # ambiguous — send to BERT


def bert_classify(text: str) -> str:
    """BERT zero-shot classification for ambiguous questions."""
    result = classifier(text, CANDIDATE_LABELS)
    top_label = result["labels"][0]
    return "MCQ" if "multiple choice" in top_label else "descriptive"


def classify_question(text: str) -> str:
    """
    Hybrid classifier:
    1. Try rule-based first (fast, accurate for clear patterns)
    2. Fall back to BERT for ambiguous cases
    """
    rule_result = rule_based_classify(text)
    if rule_result is not None:
        return rule_result
    return bert_classify(text)


def classify_all_questions(questions: List[Question]) -> List[Question]:
    classified = []
    for q in questions:
        question_type = classify_question(q.question_text)
        print(f"Q{q.question_number}: [{question_type}] {q.question_text[:60]}...")
        classified.append(Question(
            question_number=q.question_number,
            question_text=q.question_text,
            question_type=question_type
        ))
    return classified