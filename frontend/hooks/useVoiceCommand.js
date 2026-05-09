import { useState, useCallback } from 'react';
import { listenForSpeech, detectIntent } from '../services/examService';

// ── Voice States ─────────────────────────────────────────────────────────────
export const VOICE_STATES = {
  IDLE:       'IDLE',
  LISTENING:  'LISTENING',
  PROCESSING: 'PROCESSING',
  SUCCESS:    'SUCCESS',
  ERROR:      'ERROR',
  LOW_CONFIDENCE: 'LOW_CONFIDENCE',
};

export const useVoiceCommand = ({
  currentQuestion  = 1,
  totalQuestions   = 1,
  timeoutSeconds   = 25,
  onIntent         = null,   // callback when intent detected
  onAnswer         = null,   // callback when plain answer detected
  onError          = null,   // callback on error
}) => {
  const [voiceState, setVoiceState]     = useState(VOICE_STATES.IDLE);
  const [lastHeardText, setLastHeardText] = useState('');
  const [lastIntent, setLastIntent]     = useState(null);
  const [errorMessage, setErrorMessage] = useState('');

  // ── Known command intents ─────────────────────────────────────────────────
  const COMMAND_INTENTS = [
    'REPEAT_QUESTION',
    'NEXT_QUESTION',
    'PREVIOUS_QUESTION',
    'GO_TO_QUESTION',
    'START_ANSWER',
    'STOP_ANSWER',
    'CHANGE_ANSWER',
    'SKIP_QUESTION',
    'SUBMIT_EXAM',
    'PAUSE',
  ];

  // ── Main listen + detect flow ─────────────────────────────────────────────
  const startListening = useCallback(async () => {
    setVoiceState(VOICE_STATES.LISTENING);
    setErrorMessage('');
    setLastHeardText('');
    setLastIntent(null);

    try {
      // Step 1 — Listen
      const result = await listenForSpeech(timeoutSeconds);

      // Step 2 — Confidence check
      if (result.retry_needed) {
        setVoiceState(VOICE_STATES.LOW_CONFIDENCE);
        setErrorMessage('Could not hear clearly. Please repeat.');
        if (onError) onError('LOW_CONFIDENCE', result);
        return {
          success: false,
          reason: 'LOW_CONFIDENCE',
          text: result.heard_text,
          confidence: result.confidence,
        };
      }

      setLastHeardText(result.heard_text);
      setVoiceState(VOICE_STATES.PROCESSING);

      // Step 3 — Intent detection
      const intent = await detectIntent(
        result.heard_text,
        currentQuestion,
        totalQuestions
      );

      setLastIntent(intent);

      // Step 4 — Route to correct callback
      const isCommand = COMMAND_INTENTS.includes(intent.intent);

      if (isCommand && onIntent) {
        onIntent(intent, result.heard_text);
      } else if (!isCommand && onAnswer) {
        onAnswer(result.heard_text, intent);
      }

      setVoiceState(VOICE_STATES.SUCCESS);

      return {
        success:   true,
        text:      result.heard_text,
        confidence: result.confidence,
        intent,
        isCommand,
      };

    } catch (err) {
      setVoiceState(VOICE_STATES.ERROR);
      setErrorMessage(err.message);
      if (onError) onError('ERROR', err);
      return {
        success: false,
        reason:  'ERROR',
        error:   err.message,
      };
    }
  }, [currentQuestion, totalQuestions, timeoutSeconds, onIntent, onAnswer, onError]);

  // ── Reset state ───────────────────────────────────────────────────────────
  const reset = useCallback(() => {
    setVoiceState(VOICE_STATES.IDLE);
    setLastHeardText('');
    setLastIntent(null);
    setErrorMessage('');
  }, []);

  // ── Exposed to UI ─────────────────────────────────────────────────────────
  return {
    voiceState,
    lastHeardText,
    lastIntent,
    errorMessage,
    startListening,
    reset,
    isListening:   voiceState === VOICE_STATES.LISTENING,
    isProcessing:  voiceState === VOICE_STATES.PROCESSING,
    isError:       voiceState === VOICE_STATES.ERROR,
    isLowConfidence: voiceState === VOICE_STATES.LOW_CONFIDENCE,
  };
};