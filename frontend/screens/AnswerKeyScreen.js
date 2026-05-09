import React, { useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  TextInput, StyleSheet, ActivityIndicator
} from 'react-native';
import Navbar from '../components/Navbar';
import { saveAnswerKey } from '../services/api';
import { colors, spacing, radius, shadow } from '../theme';

export default function AnswerKeyScreen({ navigation, route }) {
  const { examId, questions, language = 'en' } = route.params;
  const [answers, setAnswers] = useState(
    questions.map(q => ({
      question_number:      q.question_number,
      correct_answer:       '',
      similarity_threshold: q.question_type === 'MCQ' ? 1.0 : 0.65,
      question_type:        q.question_type,
      question_text:        q.question_text,
    }))
  );
  const [loading, setLoading] = useState(false);

  const update = (i, field, val) => {
    const c = [...answers]; c[i] = { ...c[i], [field]: val }; setAnswers(c);
  };

  const handleSubmit = async () => {
    const empty = answers.find(a => !a.correct_answer.trim());
    if (empty) { alert(`Fill answer for Q${empty.question_number}`); return; }
    setLoading(true);
    try {
      await saveAnswerKey(examId, answers);
      navigation.navigate('StudentExam', { examId, language });
    } catch {
      alert('Failed to save. Please try again.');
    } finally { setLoading(false); }
  };

  const filled   = answers.filter(a => a.correct_answer.trim()).length;
  const progress = filled / answers.length;

  return (
    <View style={styles.root}>
      <Navbar navigation={navigation} currentScreen="AnswerKey" />

      {/* Sub-header */}
      <View style={styles.subHeader}>
        <View>
          <Text style={styles.subTitle}>Set Answer Key</Text>
          <Text style={styles.subMeta}>Exam <Text style={styles.examId}>{examId}</Text></Text>
        </View>
        <View style={styles.progressBlock}>
          <Text style={styles.progressTxt}>{filled}/{answers.length} filled</Text>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
          </View>
        </View>
      </View>

      {/* Info */}
      <View style={styles.infoBar}>
        <Text style={styles.infoTxt}>
          MCQ: enter <Text style={styles.code}>a</Text> / <Text style={styles.code}>b</Text> / <Text style={styles.code}>c</Text> / <Text style={styles.code}>d</Text>
          {'  ·  '}Descriptive: enter the full model answer
        </Text>
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}>
        {answers.map((ans, i) => {
          const isMCQ   = ans.question_type === 'MCQ';
          const filled  = ans.correct_answer.trim().length > 0;
          return (
            <View key={ans.question_number} style={[styles.card, filled && styles.cardFilled]}>
              <View style={[styles.accent, isMCQ ? styles.accentMCQ : styles.accentDesc]} />
              <View style={styles.cardBody}>

                {/* Card header */}
                <View style={styles.cardHeader}>
                  <View style={styles.cardHeaderL}>
                    <View style={[styles.numCircle, filled && styles.numCircleDone]}>
                      {filled
                        ? <Text style={styles.numCheck}>✓</Text>
                        : <Text style={styles.numTxt}>{ans.question_number}</Text>
                      }
                    </View>
                    <View style={[styles.typePill, isMCQ ? styles.pillMCQ : styles.pillDesc]}>
                      <Text style={[styles.pillTxt, isMCQ ? styles.pillMCQTxt : styles.pillDescTxt]}>
                        {isMCQ ? 'MCQ' : 'Descriptive'}
                      </Text>
                    </View>
                  </View>
                  {!filled && (
                    <View style={styles.reqBadge}>
                      <Text style={styles.reqTxt}>Required</Text>
                    </View>
                  )}
                </View>

                {/* Preview */}
                <Text style={styles.preview} numberOfLines={2}>{ans.question_text}</Text>

                {/* Input */}
                <Text style={styles.inputLabel}>{isMCQ ? 'CORRECT OPTION' : 'MODEL ANSWER'}</Text>
                <TextInput
                  style={[styles.input, !isMCQ && styles.inputMulti, filled && styles.inputFilled]}
                  value={ans.correct_answer}
                  onChangeText={v => update(i, 'correct_answer', v)}
                  placeholder={isMCQ ? 'e.g.  b' : 'Enter the model answer...'}
                  multiline={!isMCQ}
                  accessibilityLabel={`Answer for Q${ans.question_number}`}
                />

                {/* Threshold */}
                {!isMCQ && (
                  <View>
                    <View style={styles.threshRow}>
                      <Text style={styles.inputLabel}>SIMILARITY THRESHOLD</Text>
                      <View style={styles.threshVal}>
                        <Text style={styles.threshValTxt}>{ans.similarity_threshold}</Text>
                      </View>
                    </View>
                    <View style={styles.chips}>
                      {[
                        { v: 0.50, hint: 'Lenient' },
                        { v: 0.60, hint: '' },
                        { v: 0.65, hint: 'Recommended' },
                        { v: 0.70, hint: '' },
                        { v: 0.80, hint: 'Strict' },
                      ].map(({ v, hint }) => {
                        const on = ans.similarity_threshold === v;
                        return (
                          <TouchableOpacity key={v}
                            style={[styles.chip, on && styles.chipOn]}
                            onPress={() => update(i, 'similarity_threshold', v)}
                            accessibilityRole="button">
                            <Text style={[styles.chipN, on && styles.chipNOn]}>{v}</Text>
                            {hint ? <Text style={[styles.chipHint, on && styles.chipHintOn]}>{hint}</Text> : null}
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                )}
              </View>
            </View>
          );
        })}
        <View style={{ height: 80 }} />
      </ScrollView>

      {/* Footer */}
      <View style={styles.footer}>
        <View>
          {filled === answers.length
            ? <Text style={styles.allDone}>✓  All answers filled — ready to start</Text>
            : <Text style={styles.footerHint}>{answers.length - filled} answer{answers.length - filled !== 1 ? 's' : ''} remaining</Text>
          }
        </View>
        <TouchableOpacity
          style={[styles.submitBtn, loading && styles.submitBtnOff]}
          onPress={handleSubmit} disabled={loading}
          accessibilityRole="button"
        >
          {loading
            ? <ActivityIndicator color="#fff" size="small" />
            : <Text style={styles.submitTxt}>Start Exam  ✓</Text>
          }
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },

  subHeader: {
    backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border,
    paddingHorizontal: spacing.lg, paddingVertical: 14,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12,
  },
  subTitle: { fontSize: 17, fontWeight: '800', color: colors.ink, letterSpacing: -0.3 },
  subMeta:  { fontSize: 12, color: colors.inkFaint, marginTop: 2 },
  examId:   { fontWeight: '700', color: colors.primary },

  progressBlock: { minWidth: 130 },
  progressTxt:   { fontSize: 12, fontWeight: '700', color: colors.ink, marginBottom: 5 },
  progressTrack: { height: 4, backgroundColor: colors.border, borderRadius: 2, overflow: 'hidden' },
  progressFill:  { height: 4, backgroundColor: colors.primary, borderRadius: 2 },

  infoBar: {
    backgroundColor: '#FFFBEB', borderBottomWidth: 1, borderBottomColor: '#FDE68A',
    paddingHorizontal: spacing.lg, paddingVertical: 8,
  },
  infoTxt:  { fontSize: 12, color: '#92400E', lineHeight: 18 },
  code: { fontFamily: 'monospace', backgroundColor: '#FDE68A', paddingHorizontal: 3, borderRadius: 2, fontWeight: '700' },

  scroll:  { flex: 1 },
  content: { padding: spacing.md, maxWidth: 800, alignSelf: 'center', width: '100%' },

  card: {
    flexDirection: 'row', backgroundColor: colors.surface,
    borderRadius: radius.lg, marginBottom: spacing.md,
    borderWidth: 1, borderColor: colors.border, overflow: 'hidden', ...shadow.sm,
  },
  cardFilled: { borderColor: '#BBF7D0' },
  accent:     { width: 4 },
  accentMCQ:  { backgroundColor: '#16A34A' },
  accentDesc: { backgroundColor: '#D97706' },
  cardBody:   { flex: 1, padding: spacing.md },

  cardHeader:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  cardHeaderL: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  numCircle: {
    width: 24, height: 24, borderRadius: 12,
    backgroundColor: colors.surfaceWarm, borderWidth: 1.5,
    borderColor: colors.border, alignItems: 'center', justifyContent: 'center',
  },
  numCircleDone: { backgroundColor: colors.successLight, borderColor: colors.success },
  numTxt:   { fontSize: 11, fontWeight: '800', color: colors.inkMid },
  numCheck: { fontSize: 12, fontWeight: '800', color: colors.success },

  typePill:    { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.full },
  pillMCQ:     { backgroundColor: '#DCFCE7' },
  pillDesc:    { backgroundColor: '#FEF3C7' },
  pillTxt:     { fontSize: 11, fontWeight: '700' },
  pillMCQTxt:  { color: '#14532D' },
  pillDescTxt: { color: '#92400E' },

  reqBadge: { backgroundColor: colors.errorLight, paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.full },
  reqTxt:   { fontSize: 10, fontWeight: '700', color: colors.error },

  preview: {
    fontSize: 12, color: colors.inkLight, lineHeight: 18, marginBottom: 14,
    backgroundColor: colors.surfaceWarm, borderRadius: radius.xs,
    padding: 8, borderWidth: 1, borderColor: colors.border,
  },

  inputLabel: {
    fontSize: 9, fontWeight: '800', color: colors.inkFaint,
    letterSpacing: 1, marginBottom: 6,
  },
  input: {
    borderWidth: 1.5, borderColor: colors.border, borderRadius: radius.sm,
    padding: 10, fontSize: 14, color: colors.ink,
    backgroundColor: colors.background, marginBottom: 12,
  },
  inputMulti:  { minHeight: 80 },
  inputFilled: { borderColor: '#86EFAC', backgroundColor: '#F0FDF4' },

  threshRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  threshVal: { backgroundColor: colors.primary, paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.full },
  threshValTxt: { fontSize: 11, fontWeight: '800', color: '#fff' },

  chips: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  chip: {
    paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.sm,
    borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.background,
    alignItems: 'center',
  },
  chipOn:      { backgroundColor: colors.ink, borderColor: colors.ink },
  chipN:       { fontSize: 12, fontWeight: '700', color: colors.inkLight },
  chipNOn:     { color: '#fff' },
  chipHint:    { fontSize: 9, color: colors.inkFaint, marginTop: 1 },
  chipHintOn:  { color: 'rgba(255,255,255,0.6)' },

  footer: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    padding: spacing.md, paddingHorizontal: spacing.lg,
    backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border,
    flexWrap: 'wrap', gap: 10,
  },
  footerHint: { fontSize: 13, color: colors.inkFaint },
  allDone:    { fontSize: 13, fontWeight: '700', color: colors.success },
  submitBtn: {
    backgroundColor: colors.success, borderRadius: radius.md,
    paddingVertical: 12, paddingHorizontal: 24,
    flexDirection: 'row', alignItems: 'center', gap: 8,
  },
  submitBtnOff: { backgroundColor: '#86EFAC' },
  submitTxt:    { color: '#fff', fontSize: 14, fontWeight: '800' },
});