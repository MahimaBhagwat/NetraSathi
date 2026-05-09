import { BASE_URL } from '../config';
import * as Haptics from 'expo-haptics';


// ── Fetch exam session (questions + duration) ─────────────────────────────
export const fetchExamSession = async (examId) => {
  try {
    const response = await fetch(`${BASE_URL}/admin/questions/${examId}`);
    if (!response.ok) {
      throw new Error(`Exam not found for ID: ${examId}`);
    }
    const data = await response.json();
    return data;
    // Returns:
    // {
    //   exam_id, total_questions, exam_duration_minutes,
    //   questions: [{ question_number, question_text, question_type }]
    // }
  } catch (error) {
    throw new Error(`Failed to fetch exam: ${error.message}`);
  }
};

// ── Speak text via TTS ────────────────────────────────────────────────────
export const speakText = async (text, lang = 'en') => {
  try {
    const response = await fetch(`${BASE_URL}/voice/speak`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
    });
    if (!response.ok) {
      throw new Error('TTS failed');
    }
    return await response.json();
  } catch (error) {
    throw new Error(`TTS error: ${error.message}`);
  }
};

// ── Listen for student speech ─────────────────────────────────────────────
export const listenForSpeech = async (timeoutSeconds = 25, lang = 'en') => {
  try {
    const response = await fetch(`${BASE_URL}/voice/listen`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ timeout_seconds: timeoutSeconds, lang }),
    });
    if (!response.ok) {
      throw new Error('STT failed');
    }
    const data = await response.json();
    return data;
    // Returns:
    // { text, confidence, repeat_needed }
  } catch (error) {
    throw new Error(`STT error: ${error.message}`);
  }
};

// ── Detect intent from spoken text ───────────────────────────────────────
export const detectIntent = async (text, currentQuestion, totalQuestions) => {
  try {
    const response = await fetch(`${BASE_URL}/intent/detect`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text,
        current_question: currentQuestion,
        total_questions: totalQuestions,
      }),
    });
    if (!response.ok) {
      throw new Error('Intent detection failed');
    }
    return await response.json();
    // Returns:
    // { intent, question_id, confidence, requires_confirmation, needs_clarification }
  } catch (error) {
    throw new Error(`Intent error: ${error.message}`);
  }
};

// ── Save student answer ───────────────────────────────────────────────────
export const saveAnswer = async (
  examId,
  questionNumber,
  answerText,
  questionType,
) => {
  try {
    const response = await fetch(`${BASE_URL}/evaluation/evaluate/single`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        exam_id:         examId,
        question_number: questionNumber,
        student_answer:  answerText,
        question_type:   questionType,
      }),
    });
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.detail || 'Failed to save answer');
    }
    return await response.json();
  } catch (error) {
    throw new Error(`Save answer error: ${error.message}`);
  }
};

// ── Submit exam ───────────────────────────────────────────────────────────
export const submitExam = async (examId) => {
  try {
    const response = await fetch(`${BASE_URL}/evaluation/submit/${examId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });
    if (!response.ok) {
      throw new Error('Submission failed');
    }
    return await response.json();
  } catch (error) {
    throw new Error(`Submit error: ${error.message}`);
  }
};

// ── Check internet connectivity ───────────────────────────────────────────
export const checkConnectivity = async () => {
  try {
    const response = await fetch(`${BASE_URL}/`, { method: 'GET' });
    return response.ok;
  } catch {
    return false;
  }
};
export const dictateQuestions = async () => {
  const response = await fetch(`${BASE_URL}/voice/dictate-questions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });
  if (!response.ok) throw new Error('Dictation failed');
  return await response.json();
};

// ── Haptic Feedback (iPhone only) ────────────────────────────────────────

export const triggerHaptic = async (pattern) => {
  try {
    switch (pattern) {
      case 'confirmed':
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        break;
      case 'answer_saved':
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        await new Promise(r => setTimeout(r, 120));
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        break;
      case 'error':
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
        await new Promise(r => setTimeout(r, 100));
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
        await new Promise(r => setTimeout(r, 100));
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
        break;
      case 'submitted':
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        break;
      case 'warning':
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        break;
      default:
        await Haptics.selectionAsync();
    }
  } catch {
    console.log(`[HAPTIC] ${pattern} (not available on this device)`);
  }
};
