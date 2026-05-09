import os
import io
import tempfile
import socket
import threading
import numpy as np
import sounddevice as sd
import soundfile as sf
import speech_recognition as sr
import pyttsx3
import pygame
import whisper
from gtts import gTTS
from config.settings import CONFIDENCE_THRESHOLD

# ── Load Whisper offline model once at startup ──────────────────────────────
print("Loading Whisper offline STT model...")
whisper_model = whisper.load_model("base")
print("Whisper model loaded successfully.")

# ── Initialize pyttsx3 offline TTS engine ───────────────────────────────────
offline_tts = pyttsx3.init()
offline_tts.setProperty("rate", 150)
offline_tts.setProperty("volume", 1.0)

# ── Initialize pygame for playing Google TTS audio ──────────────────────────
pygame.mixer.init()

SAMPLE_RATE = 16000        # 16kHz — required by Whisper
RECORD_SECONDS = 30        # max recording duration


# ── Internet Check ───────────────────────────────────────────────────────────
def is_online() -> bool:
    try:
        test_socket = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        test_socket.settimeout(3)
        test_socket.connect(("8.8.8.8", 53))
        test_socket.close()
        return True
    except OSError:
        return False


# ── Microphone Recording (using sounddevice) ────────────────────────────────

def record_audio_with_silence_detection(
    silence_threshold: int = 500,
    silence_duration: float = 2.0,
    timeout_seconds: int = 25       
) -> str:
    """
    Records until the student stops speaking.
    Stops automatically after 2 seconds of silence.
    Hard cap at timeout_seconds to prevent infinite recording.
    """
    print(f"[MIC] Listening... will stop after 2s of silence or {timeout_seconds}s max.")

    chunk_duration = 0.1
    chunk_size = int(SAMPLE_RATE * chunk_duration)
    audio_chunks = []
    silent_chunks = 0
    speaking_started = False
    max_chunks = int(timeout_seconds / chunk_duration)   

    with sd.InputStream(samplerate=SAMPLE_RATE, channels=1, dtype="int16") as stream:
        for _ in range(max_chunks):
            chunk, _ = stream.read(chunk_size)
            audio_chunks.append(chunk)

            volume = np.abs(chunk).mean()

            if volume > silence_threshold:
                speaking_started = True
                silent_chunks = 0
            elif speaking_started:
                silent_chunks += 1

            if speaking_started and silent_chunks >= (silence_duration / chunk_duration):
                print("[MIC] Silence detected — stopping recording.")
                break

    audio_data = np.concatenate(audio_chunks, axis=0)

    with tempfile.NamedTemporaryFile(delete=False, suffix=".wav") as f:
        sf.write(f.name, audio_data, SAMPLE_RATE)
        return f.name


# ── TTS ──────────────────────────────────────────────────────────────────────
def speak_online(text: str, lang: str = "en"):
    """Google TTS — requires internet."""
    tts = gTTS(text=text, lang=lang, slow=False)
    with tempfile.NamedTemporaryFile(delete=False, suffix=".mp3") as f:
        temp_path = f.name
        tts.save(temp_path)

    try:
        pygame.mixer.music.load(temp_path)
        pygame.mixer.music.play()
        while pygame.mixer.music.get_busy():
            pygame.time.Clock().tick(10)
        pygame.mixer.music.unload()   # ← release file lock before deleting
    finally:
        os.unlink(temp_path)


def speak_offline(text: str, lang: str = "en"):
    """pyttsx3 TTS — works without internet."""
    offline_tts.say(text)
    offline_tts.runAndWait()


def speak(text: str, lang: str = "en"):
    """Auto-switch TTS based on internet availability."""
    print(f"[TTS] Speaking: {text[:60]}...")
    LANG_MAP = {
        "en": "en",
        "hi": "hi",   # Hindi
        "mr": "mr",   # Marathi
    }
    tts_lang = LANG_MAP.get(lang, "en")
    if is_online():
        try:
            speak_online(text, lang=lang)
        except Exception as e:
            print(f"[TTS] Google TTS failed: {e}. Using offline.")
            speak_offline(text)
    else:
        speak_offline(text)


# ── STT ──────────────────────────────────────────────────────────────────────
def listen_online(audio_path: str, lang: str = "en") -> dict:
    """
    Google STT — reads from wav file using SpeechRecognition.
    """
    LANG_MAP = {
        "en": "en-IN",
        "hi": "hi-IN",
        "mr": "mr-IN",
    }
    recognizer = sr.Recognizer()
    with sr.AudioFile(audio_path) as source:
        audio = recognizer.record(source)

    try:
        result = recognizer.recognize_google(
            audio,
            language=LANG_MAP.get(lang, "en-IN"),
            show_all=True
        )

        if not result or "alternative" not in result:
            return {"text": "", "confidence": 0.0}

        best = result["alternative"][0]
        text = best.get("transcript", "")
        confidence = best.get("confidence", 0.5)
        return {"text": text, "confidence": float(confidence)}

    except sr.UnknownValueError:
        return {"text": "", "confidence": 0.0}
    except sr.RequestError as e:
        print(f"[STT] Google STT error: {e}")
        return {"text": "", "confidence": 0.0}


def listen_offline(audio_path: str, lang: str = "en") -> dict:
    """Whisper offline STT — reads from wav file."""
    result = whisper_model.transcribe(audio_path, language=lang)
    text = result.get("text", "").strip()

    segments = result.get("segments", [])
    if segments:
        avg_logprob = sum(s["avg_logprob"] for s in segments) / len(segments)
        avg_no_speech = sum(s["no_speech_prob"] for s in segments) / len(segments)

        # Good Whisper transcription: logprob > -0.5, no_speech < 0.5
        # Map to confidence: logprob of -0.5 → 0.85, -1.0 → 0.6, -1.5 → 0.3
        if avg_no_speech > 0.8:
            confidence = 0.0   # clearly no speech detected
        elif avg_logprob > -0.3:
            confidence = 0.95
        elif avg_logprob > -0.5:
            confidence = 0.85
        elif avg_logprob > -0.8:
            confidence = 0.70
        elif avg_logprob > -1.0:
            confidence = 0.55
        else:
            confidence = 0.3
    else:
        # No segments means no speech detected
        confidence = 0.0

    return {"text": text, "confidence": round(confidence, 2)}


def listen(timeout_seconds: int = 25, lang: str = "en") -> dict:
    audio_path = record_audio_with_silence_detection(timeout_seconds=timeout_seconds)
    try:
        if is_online():
            result = listen_online(audio_path, lang=lang)
            if not result["text"] or result["confidence"] < 0.3:
                whisper_result = listen_offline(audio_path, lang=lang)
                if whisper_result["text"]:
                    result = whisper_result
        else:
            result = listen_offline(audio_path, lang=lang)
    finally:
        if os.path.exists(audio_path):
            os.unlink(audio_path)
    return result


# ── Full Question Flow ───────────────────────────────────────────────────────
def ask_question_and_listen(question_text: str, lang: str = "en") -> dict:
    """
    Complete flow for one question:
    1. Read question aloud
    2. Listen for student's answer
    3. Check confidence
    4. Return result
    """
    speak(question_text, lang=lang)
    result = listen(lang=lang)

    text = result["text"]
    confidence = result["confidence"]
    passed = confidence >= CONFIDENCE_THRESHOLD

    return {
        "heard_text": text,
        "confidence": confidence,
        "confidence_passed": passed,
        "retry_needed": not passed
    }