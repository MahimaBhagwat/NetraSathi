import React from 'react';
import {
  View, Text, SafeAreaView, StyleSheet,
  StatusBar, TouchableOpacity, ScrollView,
} from 'react-native';
import { useExamFlow, EXAM_STATES } from '../hooks/useExamFlow';
import VoiceStatusIndicator from '../components/VoiceStatusIndicator';
import QuestionCard         from '../components/QuestionCard';
import ExamTimer            from '../components/ExamTimer';
import ProgressBar          from '../components/ProgressBar';

// Exam-specific palette
const E = {
  bg:      '#0C0A09',
  surface: '#1C1917',
  card:    '#292524',
  border:  '#3C3633',
  text:    '#F5F0EB',
  muted:   '#78716C',
  faint:   '#44403C',
  amber:   '#F59E0B',
  green:   '#22C55E',
  red:     '#EF4444',
  blue:    '#60A5FA',
  purple:  '#A78BFA',
};

const StudentExamScreen = ({ route }) => {
  const examId = route?.params?.examId || 'test123';
  const lang   = route?.params?.language || 'en';

  const {
    examState, questions, currentQuestion, currentIndex,
    totalQuestions, answers, skipped, statusMessage,
    totalTimeLeft, questionTimeLeft, resumeFromPause, handleFinalSubmit,
  } = useExamFlow(examId, lang);

  const isActive = examState !== EXAM_STATES.LOADING &&
                   examState !== EXAM_STATES.EXAM_COMPLETE &&
                   examState !== EXAM_STATES.ERROR;
  const isPaused = examState === EXAM_STATES.PAUSED;

  // ── Loading ──────────────────────────────────────────────────────────────
  if (examState === EXAM_STATES.LOADING) {
    return (
      <SafeAreaView style={s.safe}>
        <StatusBar barStyle="light-content" backgroundColor={E.bg} />
        <View style={s.centered}>
          <View style={s.loadPulse} />
          <Text style={s.loadTitle}>Loading Exam</Text>
          <Text style={s.loadSub}>ID: {examId}</Text>
        </View>
      </SafeAreaView>
    );
  }

  // ── Error ────────────────────────────────────────────────────────────────
  if (examState === EXAM_STATES.ERROR) {
    return (
      <SafeAreaView style={s.safe}>
        <View style={s.centered}>
          <Text style={s.errIcon}>⚠️</Text>
          <Text style={s.errTitle}>Something went wrong</Text>
          <Text style={s.errMsg}>{statusMessage}</Text>
        </View>
      </SafeAreaView>
    );
  }

  // ── Complete ─────────────────────────────────────────────────────────────
  if (examState === EXAM_STATES.EXAM_COMPLETE) {
    const answered = Object.keys(answers).length;
    return (
      <SafeAreaView style={s.safe}>
        <StatusBar barStyle="light-content" backgroundColor={E.bg} />
        <ScrollView contentContainerStyle={s.completeWrap}>
          <View style={s.completeBadge}>
            <Text style={s.completeEmoji}>🎓</Text>
          </View>
          <Text style={s.completeTitle}>Exam Complete</Text>
          <Text style={s.completeSub}>Your answers have been recorded</Text>

          <View style={s.summaryGrid}>
            {[
              { n: totalQuestions, l: 'Total',    c: E.text  },
              { n: answered,       l: 'Answered', c: E.green },
              { n: skipped.length, l: 'Skipped',  c: E.red   },
            ].map((item, i) => (
              <View key={i} style={[s.summaryCell, i > 0 && s.summarySep]}>
                <Text style={[s.summaryN, { color: item.c }]}>{item.n}</Text>
                <Text style={s.summaryL}>{item.l}</Text>
              </View>
            ))}
          </View>

          <TouchableOpacity style={s.submitBtn} onPress={handleFinalSubmit}
            accessibilityRole="button" accessibilityLabel="Submit exam">
            <Text style={s.submitTxt}>Submit Exam</Text>
          </TouchableOpacity>
          <Text style={s.voiceHint}>or say "Submit" to submit via voice</Text>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ── Main exam ─────────────────────────────────────────────────────────────
  return (
    <SafeAreaView style={s.safe}>
      <StatusBar barStyle="light-content" backgroundColor={E.bg} />

      {/* Top bar */}
      <View style={s.topBar}>
        <View style={s.topBarL}>
          <View style={s.topLogo}>
            <Text style={s.topLogoTxt}>N</Text>
          </View>
          <View>
            <Text style={s.appName}>NetraSathi</Text>
            <Text style={s.examLabel}>{examId.toUpperCase()}</Text>
          </View>
        </View>
        <ExamTimer
          totalTimeLeft={totalTimeLeft}
          questionTimeLeft={questionTimeLeft}
          examState={examState}
          totalDurationSeconds={totalTimeLeft}
        />
      </View>

      <ScrollView contentContainerStyle={s.scrollBody} showsVerticalScrollIndicator={false}>
        {/* Question */}
        {currentQuestion && (
          <QuestionCard question={currentQuestion} currentIndex={currentIndex}
            totalQuestions={totalQuestions} examState={examState} />
        )}

        {/* Voice indicator */}
        <VoiceStatusIndicator examState={examState} statusMessage={statusMessage} />

        {/* Pause */}
        {isPaused && (
          <View style={s.pauseCard}>
            <View style={s.pauseL}>
              <Text style={s.pauseEmoji}>⏸</Text>
              <View>
                <Text style={s.pauseTitle}>Exam Paused</Text>
                <Text style={s.pauseSub}>Timer is still running</Text>
              </View>
            </View>
            <TouchableOpacity style={s.resumeBtn} onPress={resumeFromPause}
              accessibilityRole="button">
              <Text style={s.resumeTxt}>▶  Resume</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Progress */}
        {isActive && (
          <ProgressBar questions={questions}
            currentQuestion={currentQuestion?.question_number}
            answers={answers} skipped={skipped} />
        )}

        {/* Commands */}
        {isActive && !isPaused && (
          <View style={s.cmdsCard}>
            <Text style={s.cmdsTitle}>VOICE COMMANDS</Text>
            <View style={s.cmdsGrid}>
              {[
                { cmd: '"Repeat"',     desc: 'Re-read question',  icon: '🔁' },
                { cmd: '"Skip"',       desc: 'Skip question',     icon: '⏭' },
                { cmd: '"Go back"',    desc: 'Previous question', icon: '⏮' },
                { cmd: '"Wait"',       desc: 'Pause exam',        icon: '⏸' },
                { cmd: '"Submit"',     desc: 'Submit exam',       icon: '✅' },
                { cmd: '"Question 5"', desc: 'Jump to Q5',        icon: '🔢' },
              ].map(h => (
                <View key={h.cmd} style={s.cmdItem}>
                  <Text style={s.cmdIcon}>{h.icon}</Text>
                  <View>
                    <Text style={s.cmdCmd}>{h.cmd}</Text>
                    <Text style={s.cmdDesc}>{h.desc}</Text>
                  </View>
                </View>
              ))}
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: E.bg },

  // Loading
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  loadPulse: { width: 56, height: 56, borderRadius: 28, backgroundColor: E.amber, marginBottom: 20, opacity: 0.8 },
  loadTitle: { fontSize: 22, fontWeight: '800', color: E.text, marginBottom: 6 },
  loadSub:   { fontSize: 13, color: E.muted },

  // Error
  errIcon:  { fontSize: 48, marginBottom: 16 },
  errTitle: { fontSize: 20, fontWeight: '800', color: E.red, marginBottom: 8 },
  errMsg:   { fontSize: 14, color: E.muted, textAlign: 'center' },

  // Complete
  completeWrap:  { alignItems: 'center', padding: 32, paddingTop: 56 },
  completeBadge: {
    width: 90, height: 90, borderRadius: 45,
    backgroundColor: E.card, borderWidth: 2, borderColor: E.green,
    alignItems: 'center', justifyContent: 'center', marginBottom: 20,
  },
  completeEmoji: { fontSize: 38 },
  completeTitle: { fontSize: 26, fontWeight: '800', color: E.text, marginBottom: 6 },
  completeSub:   { fontSize: 14, color: E.muted, marginBottom: 36, textAlign: 'center' },
  summaryGrid: {
    flexDirection: 'row', width: '100%', backgroundColor: E.card,
    borderRadius: 14, borderWidth: 1, borderColor: E.border, marginBottom: 32, overflow: 'hidden',
  },
  summaryCell:   { flex: 1, alignItems: 'center', paddingVertical: 20 },
  summarySep:    { borderLeftWidth: 1, borderLeftColor: E.border },
  summaryN:      { fontSize: 26, fontWeight: '800', marginBottom: 4 },
  summaryL:      { fontSize: 11, color: E.muted, fontWeight: '600' },
  submitBtn: {
    backgroundColor: E.green, paddingVertical: 15, paddingHorizontal: 52, borderRadius: 12, marginBottom: 12,
  },
  submitTxt:  { fontSize: 16, fontWeight: '800', color: '#fff' },
  voiceHint:  { fontSize: 13, color: E.faint },

  // Top bar
  topBar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12,
    backgroundColor: E.surface, borderBottomWidth: 1, borderBottomColor: E.border,
  },
  topBarL:    { flexDirection: 'row', alignItems: 'center', gap: 10 },
  topLogo:    { width: 32, height: 32, borderRadius: 8, backgroundColor: E.amber, alignItems: 'center', justifyContent: 'center' },
  topLogoTxt: { color: '#fff', fontSize: 15, fontWeight: '800' },
  appName:    { fontSize: 15, fontWeight: '800', color: E.text, letterSpacing: -0.3, lineHeight: 18 },
  examLabel:  { fontSize: 10, color: E.muted, fontWeight: '600', letterSpacing: 1 },

  scrollBody: { paddingBottom: 40 },

  // Pause
  pauseCard: {
    marginHorizontal: 16, marginVertical: 10,
    backgroundColor: E.card, borderRadius: 12,
    borderLeftWidth: 3, borderLeftColor: E.amber, borderWidth: 1, borderColor: E.border,
    padding: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
  },
  pauseL:     { flexDirection: 'row', alignItems: 'center', gap: 12 },
  pauseEmoji: { fontSize: 20 },
  pauseTitle: { fontSize: 13, fontWeight: '700', color: E.amber },
  pauseSub:   { fontSize: 11, color: E.muted, marginTop: 1 },
  resumeBtn:  { backgroundColor: E.amber, paddingVertical: 8, paddingHorizontal: 16, borderRadius: 8 },
  resumeTxt:  { fontSize: 12, fontWeight: '800', color: '#000' },

  // Commands
  cmdsCard: {
    margin: 16, backgroundColor: E.surface, borderRadius: 12,
    borderWidth: 1, borderColor: E.border, padding: 14,
  },
  cmdsTitle: { fontSize: 10, fontWeight: '800', color: E.muted, letterSpacing: 1.2, marginBottom: 12 },
  cmdsGrid:  { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  cmdItem: {
    width: '47%', flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: E.card, borderRadius: 8, padding: 10,
    borderWidth: 1, borderColor: E.border,
  },
  cmdIcon: { fontSize: 16 },
  cmdCmd:  { fontSize: 12, fontWeight: '700', color: E.amber },
  cmdDesc: { fontSize: 10, color: E.muted, marginTop: 1 },
});

export default StudentExamScreen;