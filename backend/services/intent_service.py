import re
import json
import os
from typing import Optional
from rapidfuzz import fuzz, process

# ── Load BERT zero-shot classifier (already loaded in Phase 2) ───────────────
# We reuse the same pipeline — no extra memory needed
from services.classifier_service import classifier as bert_classifier

INTENT_LABELS = [
    "repeat the question",
    "go to next question",
    "go to previous question",
    "go to specific question number",
    "start recording answer",
    "stop recording answer",
    "change the answer",
    "skip this question",
    "submit the exam",
    "pause or wait"
]

LABEL_TO_INTENT = {
    "repeat the question": "REPEAT_QUESTION",
    "go to next question": "NEXT_QUESTION",
    "go to previous question": "PREVIOUS_QUESTION",
    "go to specific question number": "GO_TO_QUESTION",
    "start recording answer": "START_ANSWER",
    "stop recording answer": "STOP_ANSWER",
    "change the answer": "CHANGE_ANSWER",
    "skip this question": "SKIP_QUESTION",
    "submit the exam": "SUBMIT_EXAM",
    "pause or wait": "PAUSE"
}

# ── Number word mapping ──────────────────────────────────────────────────────
NUMBER_WORDS = {
    "one": 1, "two": 2, "three": 3, "four": 4, "five": 5,
    "six": 6, "seven": 7, "eight": 8, "nine": 9, "ten": 10,
    "eleven": 11, "twelve": 12, "thirteen": 13, "fourteen": 14,
    "fifteen": 15, "sixteen": 16, "seventeen": 17, "eighteen": 18,
    "nineteen": 19, "twenty": 20
}

# ── Load patterns from JSON ──────────────────────────────────────────────────
def load_patterns() -> dict:
    pattern_path = os.path.join(
        os.path.dirname(__file__),
        "../data/intent_patterns.json"
    )
    with open(pattern_path, "r") as f:
        return json.load(f)

PATTERNS = load_patterns()


# ── Parameter Extraction ─────────────────────────────────────────────────────
def extract_question_number(text: str) -> Optional[int]:
    """
    Extracts a question number from spoken text.
    Handles:
    - Digits: "question 3", "question number 5"
    - Word numbers: "question three", "question number five"
    """
    text_lower = text.lower()

    # Try digit first: "question 3" or "question number 3"
    digit_match = re.search(
        r'question\s+(?:number\s+)?(\d+)',
        text_lower
    )
    if digit_match:
        return int(digit_match.group(1))

    # Try word number: "question five" or "question number five"
    for word, num in NUMBER_WORDS.items():
        pattern = rf'question\s+(?:number\s+)?{word}\b'
        if re.search(pattern, text_lower):
            return num

    # Try standalone digit after "go to" or "jump to"
    standalone = re.search(
        r'(?:go to|jump to|navigate to|question)\s+(?:number\s+)?(\d+)',
        text_lower
    )
    if standalone:
        return int(standalone.group(1))

    return None


# ── Rule-Based Classification ────────────────────────────────────────────────
def rule_based_intent(text: str) -> Optional[dict]:
    """
    Fast regex + keyword matching.
    Returns intent dict if confident, None if ambiguous.
    """
    text_lower = text.lower().strip()

    # ── SUBMIT guard: check this FIRST before other intents ──────────────────
    # Submit is high-stakes — we want very explicit matching
    submit_triggers = ["submit", "finish exam", "end exam", "final submission"]
    if any(trigger in text_lower for trigger in submit_triggers):
        return {
            "intent": "SUBMIT_EXAM",
            "question_id": None,
            "confidence": 0.95,
            "method": "rule"
        }

    # ── Check each intent's patterns ─────────────────────────────────────────
    for intent_name, config in PATTERNS.items():
        # Skip SUBMIT — already handled above
        if intent_name == "SUBMIT_EXAM":
            continue

        # Keyword check first (fastest)
        for keyword in config["keywords"]:
            if keyword in text_lower:
                question_id = None
                if intent_name in ("GO_TO_QUESTION", "CHANGE_ANSWER"):
                    question_id = extract_question_number(text_lower)
                return {
                    "intent": intent_name,
                    "question_id": question_id,
                    "confidence": 0.90,
                    "method": "rule_keyword"
                }

        # Pattern check (more thorough)
        for pattern in config["patterns"]:
            if re.search(pattern, text_lower):
                question_id = None
                if intent_name in ("GO_TO_QUESTION", "CHANGE_ANSWER"):
                    question_id = extract_question_number(text_lower)
                return {
                    "intent": intent_name,
                    "question_id": question_id,
                    "confidence": 0.85,
                    "method": "rule_pattern"
                }

    return None  # ambiguous — send to fuzzy or BERT


# ── Fuzzy Matching ───────────────────────────────────────────────────────────
def fuzzy_intent(text: str) -> Optional[dict]:
    """
    Uses rapidfuzz to catch near-misses like typos or
    slight STT transcription errors.
    Example: "reapeat the question" → REPEAT_QUESTION
    """
    
    if len(text.split()) > 6:
        return None
    
    # Build a flat list of all keywords for fuzzy matching
    keyword_to_intent = {}
    for intent_name, config in PATTERNS.items():
        for keyword in config["keywords"]:
            keyword_to_intent[keyword] = intent_name

    all_keywords = list(keyword_to_intent.keys())
    text_lower = text.lower().strip()

    # Find the best fuzzy match
    result = process.extractOne(
        text_lower,
        all_keywords,
        scorer=fuzz.partial_ratio,
        score_cutoff=75  # minimum 75% similarity
    )

    if result:
        matched_keyword, score, _ = result
        intent_name = keyword_to_intent[matched_keyword]
        confidence = round(score / 100, 2)

        question_id = None
        if intent_name in ("GO_TO_QUESTION", "CHANGE_ANSWER"):
            question_id = extract_question_number(text_lower)

        return {
            "intent": intent_name,
            "question_id": question_id,
            "confidence": confidence,
            "method": "fuzzy"
        }

    return None  # still ambiguous — escalate to BERT


# ── BERT Classification ──────────────────────────────────────────────────────
def bert_intent(text: str) -> dict:
    """
    Zero-shot BERT classification as final fallback.
    Only called when rule-based and fuzzy both fail.
    """
    result = bert_classifier(text, INTENT_LABELS)
    top_label = result["labels"][0]
    top_score = result["scores"][0]

    intent_name = LABEL_TO_INTENT.get(top_label, "UNKNOWN")
    question_id = None

    if intent_name in ("GO_TO_QUESTION", "CHANGE_ANSWER"):
        question_id = extract_question_number(text)

    return {
        "intent": intent_name,
        "question_id": question_id,
        "confidence": round(top_score, 2),
        "method": "bert"
    }


# ── Ambiguity Handler ────────────────────────────────────────────────────────
def handle_ambiguity(text: str, result: dict) -> dict:
    """
    Post-processing to handle edge cases:
    1. GO_TO_QUESTION without a number → ask for clarification
    2. SUBMIT_EXAM → flag for double confirmation
    3. Low confidence → flag for retry
    """
    intent = result["intent"]

    # GO_TO_QUESTION needs a number — if missing, mark as needs_clarification
    if intent == "GO_TO_QUESTION" and result["question_id"] is None:
        result["needs_clarification"] = True
        result["clarification_prompt"] = "Which question number would you like to go to?"

    # SUBMIT_EXAM always needs double confirmation — safety critical
    if intent == "SUBMIT_EXAM":
        result["requires_confirmation"] = True
        result["confirmation_prompt"] = "Are you sure you want to submit the exam? Say YES to confirm."

    # Low confidence — flag for retry
    if result["confidence"] < 0.55:
        result["low_confidence"] = True
        result["retry_prompt"] = "I didn't quite catch that. Could you repeat your command?"

    return result


# ── Main Entry Point ─────────────────────────────────────────────────────────
def detect_intent(text: str) -> dict:
    """
    Main intent detection function.
    Pipeline:
    1. Rule-based (fast, handles clear commands)
    2. Fuzzy matching (catches STT near-misses)
    3. BERT (handles truly ambiguous commands)
    4. Ambiguity handling (post-processing)
    """
    if not text or not text.strip():
        return {
            "intent": "UNKNOWN",
            "question_id": None,
            "confidence": 0.0,
            "method": "empty_input",
            "retry_prompt": "I didn't hear anything. Please repeat your command."
        }

    print(f"[INTENT] Input: '{text}'")

    NAVIGATION_KEYWORDS = [
        'repeat', 'skip', 'next', 'previous', 'go back', 'go to',
        'submit', 'wait', 'pause', 'question', 'change', 'review',
        'again', 'navigate', 'jump', 'start', 'stop', 'ready',
        'wrong', 'incorrect', 'modify', 'edit', 'redo', 'correct my', 'update', 'change my answer'
    ]
    text_lower = text.lower().strip()
    word_count = len(text_lower.split())
    has_nav_keyword = any(kw in text_lower for kw in NAVIGATION_KEYWORDS)

    if not has_nav_keyword:
        if word_count <= 4 or word_count >= 10:
            print(f"[INTENT] Plain answer detected ({word_count} words) — skipping intent detection")
            return {
                "intent": "UNKNOWN",
                "question_id": None,
                "confidence": 1.0,
                "method": "plain_answer_guard"
            }

    # Step 1 — Rule-based
    result = rule_based_intent(text)
    if result:
        print(f"[INTENT] Rule match → {result['intent']} ({result['confidence']})")
        return handle_ambiguity(text, result)

    # Step 2 — Fuzzy matching
    result = fuzzy_intent(text)
    if result:
        print(f"[INTENT] Fuzzy match → {result['intent']} ({result['confidence']})")
        return handle_ambiguity(text, result)

    # Step 3 — BERT fallback
    print(f"[INTENT] No rule/fuzzy match — using BERT")
    result = bert_intent(text)
    print(f"[INTENT] BERT → {result['intent']} ({result['confidence']})")

    return handle_ambiguity(text, result)