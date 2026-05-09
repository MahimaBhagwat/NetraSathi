import { useState, useEffect, useRef, useCallback } from 'react';
import {
  fetchExamSession,
  speakText,
  listenForSpeech,
  detectIntent,
  saveAnswer,
  submitExam,
  checkConnectivity,
  triggerHaptic,
} from '../services/examService';

// ── Exam States ──────────────────────────────────────────────────────────────
export const EXAM_STATES = {
  LOADING:              'LOADING',
  QUESTION_ANNOUNCING:  'QUESTION_ANNOUNCING',
  QUESTION_READING:     'QUESTION_READING',
  AWAITING_ANSWER:      'AWAITING_ANSWER',
  RECORDING:            'RECORDING',
  PROCESSING:           'PROCESSING',
  CONFIRMED:            'CONFIRMED',
  PROGRESS_ANNOUNCE:    'PROGRESS_ANNOUNCE',
  PAUSED:               'PAUSED',
  RE_READING:           'RE_READING',
  EXAM_COMPLETE:        'EXAM_COMPLETE',
  ERROR:                'ERROR',
};

// ── Silence Thresholds ───────────────────────────────────────────────────────
const SILENCE_FIRST     = 30;   // seconds → re-read question
const SILENCE_SECOND    = 60;   // seconds → prompt to skip or answer
const SILENCE_AUTO_SKIP = 90;   // seconds → auto skip question

// ── Time Warning Thresholds (in seconds) ────────────────────────────────────
const TIME_WARNINGS = [
  { at: 3600, message: "You have 1 hour remaining."                                    },
  { at: 1800, message: "You have 30 minutes remaining. Please pace yourself."          },
  { at:  900, message: "Warning. Only 15 minutes left."                                },
  { at:  300, message: "Final warning. Only 5 minutes remaining. Please wrap up."      },
];

export const useExamFlow = (examId, lang = 'en') => {
  // ── Core State ─────────────────────────────────────────────────────────────
  const [examState, setExamState]           = useState(EXAM_STATES.LOADING);
  const [questions, setQuestions]           = useState([]);
  const [currentIndex, setCurrentIndex]     = useState(0);
  const [answers, setAnswers]               = useState({});       // { questionNumber: answerText }
  const [skipped, setSkipped]               = useState([]);       // [questionNumbers]
  const [statusMessage, setStatusMessage]   = useState('Loading exam...');
  const [isOnline, setIsOnline]             = useState(true);

  // ── Timer State (exposed to UI) ────────────────────────────────────────────
  const [totalTimeLeft, setTotalTimeLeft]   = useState(0);        // seconds
  const [questionTimeLeft, setQuestionTimeLeft] = useState(0);    // seconds, resets per question

  // ── Internal Refs (don't trigger re-renders) ───────────────────────────────
  const examDurationRef         = useRef(0);
  const totalTimerRef           = useRef(null);
  const questionTimerRef        = useRef(null);
  const pauseReminderRef        = useRef(null);
  const answersRef              = useRef({});   
  const warnedTimesRef          = useRef([]);       // tracks which warnings already fired
  const silenceCountRef         = useRef(0);        // how many silence events on current question
  const confidenceFailCountRef  = useRef(0);        // consecutive low-confidence attempts
  const isRunningRef            = useRef(false);    // prevents duplicate flow runs
  const currentIndexRef         = useRef(0);        // mirror of currentIndex for use inside callbacks
  const questionsRef            = useRef([]);       // mirror of questions for use inside callbacks
  const examStateRef            = useRef(EXAM_STATES.LOADING);

  // ── Keep refs in sync with state ──────────────────────────────────────────
  useEffect(() => { currentIndexRef.current = currentIndex; }, [currentIndex]);
  useEffect(() => { questionsRef.current = questions; },       [questions]);
  useEffect(() => { examStateRef.current = examState; },       [examState]);
  useEffect(() => { answersRef.current = answers; }, [answers]);

  // ── Helpers ────────────────────────────────────────────────────────────────
  const setState = (newState) => {
    setExamState(newState);
    examStateRef.current = newState;
  };

  const speak = useCallback(async (text) => {
    setStatusMessage(text);
    await speakText(text, lang);
  }, [lang]);

  const clearQuestionTimer = () => {
    if (questionTimerRef.current) {
      clearInterval(questionTimerRef.current);
      questionTimerRef.current = null;
    }
  };

  // ── Total Exam Timer ───────────────────────────────────────────────────────
  const startTotalTimer = useCallback((durationSeconds) => {
    setTotalTimeLeft(durationSeconds);

    totalTimerRef.current = setInterval(() => {
      setTotalTimeLeft((prev) => {
        const next = prev - 1;

        // Fire time warnings — only between questions (not mid-recording)
        TIME_WARNINGS.forEach(({ at, message }) => {
          if (
            next === at &&
            !warnedTimesRef.current.includes(at) &&
            examStateRef.current === EXAM_STATES.AWAITING_ANSWER
          ) {
            warnedTimesRef.current.push(at);
            speakText(message);
            // Haptic warning for 5 min mark — no await needed inside setInterval
            if (at === 300) {
              triggerHaptic('warning');
            }
          }
        });

        // Time is up → auto submit
        if (next <= 0) {
          clearInterval(totalTimerRef.current);
          handleTimeUp();
          return 0;
        }

        return next;
      });
    }, 1000);
  }, []);

  // ── Per-Question Silence Timer ─────────────────────────────────────────────
  const startQuestionTimer = useCallback(() => {
    clearQuestionTimer();
    setQuestionTimeLeft(SILENCE_AUTO_SKIP);
    silenceCountRef.current = 0;

    questionTimerRef.current = setInterval(() => {
      setQuestionTimeLeft((prev) => {
        const next = prev - 1;
        const elapsed = SILENCE_AUTO_SKIP - next;

        // 30s — re-read question
        if (elapsed === SILENCE_FIRST && examStateRef.current === EXAM_STATES.AWAITING_ANSWER) {
          silenceCountRef.current += 1;
          handleSilenceReRead();
        }

        // 60s — prompt student
        if (elapsed === SILENCE_SECOND && examStateRef.current === EXAM_STATES.AWAITING_ANSWER) {
          speakText(
            "Still no response. You can say Skip to move on, or say your answer now."
          );
        }

        // 90s — auto skip
        if (next <= 0) {
          clearQuestionTimer();
          handleAutoSkip();
          return 0;
        }

        return next;
      });
    }, 1000);
  }, []);

  // ── Silence Re-Read ────────────────────────────────────────────────────────
  const handleSilenceReRead = useCallback(async () => {
    const q = questionsRef.current[currentIndexRef.current];
    if (!q) return;
    setState(EXAM_STATES.RE_READING);
    await speak("No response detected. Repeating question.");
    await speak(q.question_text);
    setState(EXAM_STATES.AWAITING_ANSWER);
  }, [speak]);

  // ── Auto Skip ─────────────────────────────────────────────────────────────
  const handleAutoSkip = useCallback(async () => {
    const q = questionsRef.current[currentIndexRef.current];
    if (!q) return;
    setSkipped((prev) => [...prev, q.question_number]);
    await speak(
      "Moving to next question to save your time. You can return later."
    );
    advanceToNext();
  }, [speak]);

  // ── Time Up → Auto Submit ──────────────────────────────────────────────────
  const handleTimeUp = useCallback(async () => {
    setState(EXAM_STATES.EXAM_COMPLETE);
    clearQuestionTimer();
    await speak("Time is up. Your exam is being submitted now.");
    await submitExam(examId);
  }, [examId, speak]);

  // ── Progress Announcement ──────────────────────────────────────────────────
  const announceProgressIfNeeded = useCallback(async (answeredCount, total) => {
    if (answeredCount > 0 && answeredCount % 5 === 0) {
      setState(EXAM_STATES.PROGRESS_ANNOUNCE);
      await speak(
        `Good progress. You have answered ${answeredCount} of ${total} questions. Keep going.`
      );
    }
  }, [speak]);

  // ── Advance to Next Question ───────────────────────────────────────────────
  const advanceToNext = useCallback(async () => {
    const nextIndex = currentIndexRef.current + 1;
    const total     = questionsRef.current.length;

    if (nextIndex >= total) {
      // All questions done
      setState(EXAM_STATES.EXAM_COMPLETE);
      clearQuestionTimer();
      await speak(
        "All questions answered. Say Submit to submit your exam, or say Review to hear your answers again."
      );
      await listenForFinalCommand();
      return;
    }

    setCurrentIndex(nextIndex);
    confidenceFailCountRef.current = 0;
    await runQuestionFlow(nextIndex);
  }, [speak]);

  // ── Single Question Flow ───────────────────────────────────────────────────
  const runQuestionFlow = useCallback(async (index) => {
    const qs    = questionsRef.current;
    const total = qs.length;
    const q     = qs[index];
    if (!q) return;

    // ── ANNOUNCING ──
    setState(EXAM_STATES.QUESTION_ANNOUNCING);
    await speak(`Question ${q.question_number} of ${total}. Listen carefully.`);

    // ── READING ──
    setState(EXAM_STATES.QUESTION_READING);
    await speak(q.question_text);

    // ── AWAITING ──
    setState(EXAM_STATES.AWAITING_ANSWER);
    await speak("Your answer?");
    startQuestionTimer();

    // ── RECORDING LOOP ──
    await recordingLoop(q);
  }, [speak, startQuestionTimer]);

  // ── Recording + Intent Loop ────────────────────────────────────────────────
  const recordingLoop = useCallback(async (question) => {
    setState(EXAM_STATES.RECORDING);

    const result = await listenForSpeech(25, lang);

    setState(EXAM_STATES.PROCESSING);
    clearQuestionTimer();

    // ── Confidence check ──
    if (result.retry_needed) {
      confidenceFailCountRef.current += 1;

      if (confidenceFailCountRef.current >= 3) {
        await speak(
          "I am having trouble hearing you. Please speak louder and clearly, then try again."
        );
      } else {
        await speak(
          "I could not hear that clearly. Please repeat your answer."
        );
      }

      setState(EXAM_STATES.AWAITING_ANSWER);
      startQuestionTimer();
      await recordingLoop(question);
      return;
    }

    // ── Reset confidence fail counter on success ──
    confidenceFailCountRef.current = 0;

    // ── Intent detection ──
    const heardText = result.heard_text.trim();

    // If response is very short (1-3 words) and contains no navigation keywords,
    // treat it directly as an answer — skip intent detection entirely
    const NAVIGATION_KEYWORDS = [
    'repeat', 'skip', 'next', 'previous', 'go back', 'go to',
    'submit', 'wait', 'pause', 'question', 'change', 'review'
    ];

    const isShortResponse = heardText.split(' ').length <= 3;
    const hasNavKeyword = NAVIGATION_KEYWORDS.some(kw =>
    heardText.toLowerCase().includes(kw)
    );

    if (isShortResponse && !hasNavKeyword) {
    // Treat directly as answer — no intent detection needed
    console.log(`[FLOW] Short response "${heardText}" — treating as direct answer`);
    await handleIntent(
        { intent: 'ANSWER', question_id: null, confidence: 1.0 },
        question,
        heardText
    );
    return;
    }

    // Longer response or contains navigation keyword — run intent detection
    const intent = await detectIntent(
    heardText,
    question.question_number,
    questionsRef.current.length
    );

    await handleIntent(intent, question, heardText);
  }, [speak, startQuestionTimer]);

  // ── Intent Handler ─────────────────────────────────────────────────────────
  const handleIntent = useCallback(async (intent, question, heardText) => {
    switch (intent.intent) {

      case 'REPEAT_QUESTION':
        await triggerHaptic('confirmed');
        setState(EXAM_STATES.RE_READING);
        await speak(`Repeating question ${question.question_number}.`);
        await speak(question.question_text);
        setState(EXAM_STATES.AWAITING_ANSWER);
        await speak("Your answer?");
        startQuestionTimer();
        await recordingLoop(question);
        break;

      case 'SKIP_QUESTION':
        await triggerHaptic('error'); 
        setSkipped((prev) => [...prev, question.question_number]);
        await speak(`Question ${question.question_number} skipped.`);
        advanceToNext();
        break;

      case 'NEXT_QUESTION':
        advanceToNext();
        break;

      case 'PREVIOUS_QUESTION': {
        const prevIndex = currentIndexRef.current - 1;
        if (prevIndex < 0) {
          await speak("You are already on the first question.");
          setState(EXAM_STATES.AWAITING_ANSWER);
          startQuestionTimer();
          await recordingLoop(question);
        } else {
          setCurrentIndex(prevIndex);
          await runQuestionFlow(prevIndex);
        }
        break;
      }

      case 'GO_TO_QUESTION': {
        if (intent.needs_clarification) {
          await speak(intent.clarification_prompt);
          setState(EXAM_STATES.AWAITING_ANSWER);
          startQuestionTimer();
          await recordingLoop(question);
          return;
        }
        const targetIndex = questionsRef.current.findIndex(
          (q) => q.question_number === intent.question_id
        );
        if (targetIndex === -1) {
          await speak(`Question ${intent.question_id} does not exist.`);
          setState(EXAM_STATES.AWAITING_ANSWER);
          startQuestionTimer();
          await recordingLoop(question);
        } else {
          setCurrentIndex(targetIndex);
          await runQuestionFlow(targetIndex);
        }
        break;
      }

      case 'PAUSE':
        setState(EXAM_STATES.PAUSED);
        await speak(
          "Exam paused. Your timer is still running. Say Ready to continue."
        );
        startPauseReminder(question);
        break;

      case 'SUBMIT_EXAM':
        if (intent.requires_confirmation) {
          await speak(intent.confirmation_prompt);
          setState(EXAM_STATES.AWAITING_ANSWER);
          startQuestionTimer();
          await recordingLoop(question);
        } else {
          await handleFinalSubmit();
        }
        break;

      case 'CHANGE_ANSWER': {
        // If they want to change a specific question number
        if (intent.question_id && intent.question_id !== question.question_number) {
          const targetIndex = questionsRef.current.findIndex(
            (q) => q.question_number === intent.question_id
          );
          if (targetIndex === -1) {
            await speak(`Question ${intent.question_id} does not exist.`);
            setState(EXAM_STATES.AWAITING_ANSWER);
            startQuestionTimer();
            await recordingLoop(question);
            return;
          }
          // Navigate to that question and re-ask
          setCurrentIndex(targetIndex);
          await speak(
            `Going to question ${intent.question_id} so you can change your answer.`
          );
          await runQuestionFlow(targetIndex);
          return;
        }

        // Change answer for CURRENT question
        // Remove previously saved answer from local state
        setAnswers((prev) => {
          const updated = { ...prev };
          delete updated[question.question_number];
          return updated;
        });

        setState(EXAM_STATES.RE_READING);
        await speak(
          `No problem. Let me re-read question ${question.question_number} so you can answer again.`
        );
        await speak(question.question_text);
        setState(EXAM_STATES.AWAITING_ANSWER);
        await speak("Your new answer?");
        startQuestionTimer();
        await recordingLoop(question);
        break;
      }

      // ── Default: treat as answer ──
      default: {
        await saveAnswer(
          examId,
          question.question_number,
          heardText,
          question.question_type
        );

        // Update local answers map
        setAnswers((prev) => ({
          ...prev,
          [question.question_number]: heardText,
        }));

        setState(EXAM_STATES.CONFIRMED);
        await triggerHaptic('answer_saved');   // ← 2 taps
        await speak(`Answer saved for question ${question.question_number}.`);

        // Progress announcement every 5 questions
        const answeredCount = Object.keys({
        ...answers,
        [question.question_number]: heardText
        }).length;

        await announceProgressIfNeeded(answeredCount, questionsRef.current.length);

        // Advance
        await advanceToNext();
        break;
      }
    }
  }, [
    speak, startQuestionTimer, recordingLoop,
    advanceToNext, runQuestionFlow, announceProgressIfNeeded, examId, answers
  ]);

  // ── Pause Reminder ─────────────────────────────────────────────────────────
  const startPauseReminder = useCallback((question) => {
    pauseReminderRef.current = setInterval(async () => {
      if (examStateRef.current !== EXAM_STATES.PAUSED) {
        clearInterval(pauseReminderRef.current);
        return;
      }
      await speak(
        "Exam is paused. Your time is still counting down. Say Ready to continue."
      );
    }, 60000);
  }, [speak]);

  // ── Resume from Pause ──────────────────────────────────────────────────────
  const resumeFromPause = useCallback(async () => {
    if (examStateRef.current !== EXAM_STATES.PAUSED) return;
    clearInterval(pauseReminderRef.current);
    const q = questionsRef.current[currentIndexRef.current];
    setState(EXAM_STATES.AWAITING_ANSWER);
    await speak("Resuming exam.");
    startQuestionTimer();
    await recordingLoop(q);
  }, [speak, startQuestionTimer, recordingLoop]);

  // ── Final Submit ───────────────────────────────────────────────────────────
  const handleFinalSubmit = useCallback(async () => {
    setState(EXAM_STATES.EXAM_COMPLETE);
    clearQuestionTimer();
    if (totalTimerRef.current) clearInterval(totalTimerRef.current);
    await triggerHaptic('submitted');    // ← success notification
    await speak("Submitting your exam now. Please wait.");
    await submitExam(examId);
    await speak("Your exam has been submitted successfully. Well done.");
  }, [examId, speak]);

  // ── Load Exam on Mount ─────────────────────────────────────────────────────
  useEffect(() => {
    if (isRunningRef.current) return;
    isRunningRef.current = true;

    const loadAndStart = async () => {
      try {
        // Check connectivity on startup and log it
        const online = await checkConnectivity();
        setIsOnline(online);
        console.log(`[EXAM] Running in ${online ? 'ONLINE' : 'OFFLINE'} mode`);
        const session = await fetchExamSession(examId);
        setQuestions(session.questions);
        questionsRef.current = session.questions;

        const durationSeconds = session.exam_duration_minutes * 60;
        examDurationRef.current = durationSeconds;

        startTotalTimer(durationSeconds);

        await speak(
          `Exam loaded. ${session.total_questions} questions. ` +
          `You have ${session.exam_duration_minutes} minutes. ` +
          `Say Ready when you want to begin.`
        );

        setState(EXAM_STATES.AWAITING_ANSWER);

        // Wait for "Ready" command
        const readyResult = await listenForSpeech(60);
        await runQuestionFlow(0);

      } catch (err) {
        setState(EXAM_STATES.ERROR);
        setStatusMessage(`Error: ${err.message}`);
        await speak("There was an error loading the exam. Please contact the admin.");
      }
    };

    loadAndStart();

    // Cleanup on unmount
    return () => {
      if (totalTimerRef.current)   clearInterval(totalTimerRef.current);
      if (questionTimerRef.current) clearInterval(questionTimerRef.current);
      if (pauseReminderRef.current) clearInterval(pauseReminderRef.current);
    };
  }, [examId]);


  // ── Final Command Listener ─────────────────────────────────────────────────
    const listenForFinalCommand = useCallback(async () => {
    setState(EXAM_STATES.AWAITING_ANSWER);

    const result = await listenForSpeech(30, lang);

    if (!result.heard_text) {
        await speak("I didn't hear anything. Say Submit to submit or Review to hear answers.");
        await listenForFinalCommand();
        return;
    }

    const text = result.heard_text.toLowerCase();

    if (text.includes('submit') || text.includes('finish') || text.includes('done')) {
        await handleFinalSubmit();
        return;
    }

    if (text.includes('review') || text.includes('hear') || text.includes('check')) {
        setState(EXAM_STATES.QUESTION_READING);
        await speak("Reviewing your answers.");

        for (const q of questionsRef.current) {
        const savedAnswer = answersRef.current[q.question_number];  // ← USE REF
        if (savedAnswer) {
            await speak(
            `Question ${q.question_number}: ${q.question_text}. Your answer was: ${savedAnswer}.`
            );
        } else {
            await speak(`Question ${q.question_number} was skipped.`);
        }
        }

        await speak("Review complete. Say Submit to submit your exam.");
        await listenForFinalCommand();
        return;
    }

    await speak("Please say Submit to submit your exam, or Review to hear your answers.");
    await listenForFinalCommand();

    }, [speak, handleFinalSubmit]);

  // ── Exposed to UI ──────────────────────────────────────────────────────────
  return {
    examState,
    questions,
    currentQuestion: questions[currentIndex] || null,
    currentIndex,
    totalQuestions: questions.length,
    answers,
    skipped,
    statusMessage,
    totalTimeLeft,
    questionTimeLeft,
    isOnline,
    resumeFromPause,
    handleFinalSubmit,
  };
};