import React, { useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, ActivityIndicator
} from 'react-native';
import Navbar from '../components/Navbar';
import AdminQuestionCard from '../components/AdminQuestionCard';
import { saveCorrections } from '../services/api';
import { colors, spacing, radius, shadow } from '../theme';

export default function ReviewQuestionsScreen({ navigation, route }) {
  const { examId, questions: initial, durationMinutes = 180, language = 'en' } = route.params;
  const [questions, setQuestions] = useState(initial);
  const [loading, setLoading]     = useState(false);

  const updateQuestion = (index, updated) => {
    const copy = [...questions]; copy[index] = updated; setQuestions(copy);
  };

  const handleSave = async () => {
    setLoading(true);
    try {
      await saveCorrections(examId, questions, durationMinutes);
      navigation.navigate('AnswerKey', { examId, questions, durationMinutes, language });
    } catch {
      alert('Failed to save. Please try again.');
    } finally { setLoading(false); }
  };

  const mcq  = questions.filter(q => q.question_type === 'MCQ').length;
  const desc = questions.length - mcq;

  return (
    <View style={styles.root}>
      <Navbar navigation={navigation} currentScreen="ReviewQuestions" />

      {/* Sub-header */}
      <View style={styles.subHeader}>
        <View>
          <Text style={styles.subTitle}>Review Questions</Text>
          <Text style={styles.subMeta}>
            Exam <Text style={styles.examId}>{examId}</Text>
            {'  ·  '}{durationMinutes} min
            {'  ·  '}{language.toUpperCase()}
          </Text>
        </View>
        <View style={styles.counters}>
          <View style={[styles.counter, { borderColor: '#16A34A22', backgroundColor: '#DCFCE7' }]}>
            <Text style={[styles.counterN, { color: '#14532D' }]}>{mcq}</Text>
            <Text style={[styles.counterL, { color: '#16A34A' }]}>MCQ</Text>
          </View>
          <View style={[styles.counter, { borderColor: '#D9770622', backgroundColor: '#FEF3C7' }]}>
            <Text style={[styles.counterN, { color: '#92400E' }]}>{desc}</Text>
            <Text style={[styles.counterL, { color: '#D97706' }]}>Descriptive</Text>
          </View>
        </View>
      </View>

      {/* Info bar */}
      <View style={styles.infoBar}>
        <Text style={styles.infoText}>
          💡  Tap any question to edit OCR errors. Tap the type badge to toggle MCQ ↔ Descriptive.
        </Text>
      </View>

      {/* List */}
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}>
        {questions.map((q, i) => (
          <AdminQuestionCard key={q.question_number} question={q}
            onUpdate={(u) => updateQuestion(i, u)} />
        ))}
        <View style={{ height: 80 }} />
      </ScrollView>

      {/* Footer */}
      <View style={styles.footer}>
        <View>
          <Text style={styles.footerMain}>{questions.length} questions ready</Text>
          <Text style={styles.footerSub}>Next: set correct answers</Text>
        </View>
        <TouchableOpacity
          style={[styles.nextBtn, loading && styles.nextBtnOff]}
          onPress={handleSave} disabled={loading}
          accessibilityRole="button"
        >
          {loading
            ? <ActivityIndicator color="#fff" size="small" />
            : <Text style={styles.nextTxt}>Set Answer Key  →</Text>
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
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10,
  },
  subTitle:  { fontSize: 17, fontWeight: '800', color: colors.ink, letterSpacing: -0.3 },
  subMeta:   { fontSize: 12, color: colors.inkFaint, marginTop: 2 },
  examId:    { fontWeight: '700', color: colors.primary },
  counters:  { flexDirection: 'row', gap: 8 },
  counter: {
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.sm,
    borderWidth: 1, alignItems: 'center', minWidth: 64,
  },
  counterN: { fontSize: 18, fontWeight: '800', lineHeight: 22 },
  counterL: { fontSize: 10, fontWeight: '700', letterSpacing: 0.5 },

  infoBar: {
    backgroundColor: '#FFFBEB', borderBottomWidth: 1, borderBottomColor: '#FDE68A',
    paddingHorizontal: spacing.lg, paddingVertical: 9,
  },
  infoText: { fontSize: 12, color: '#92400E', lineHeight: 18 },

  scroll:  { flex: 1 },
  content: { padding: spacing.md, maxWidth: 800, alignSelf: 'center', width: '100%' },

  footer: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    padding: spacing.md, paddingHorizontal: spacing.lg,
    backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border,
    ...shadow.xs, flexWrap: 'wrap', gap: 10,
  },
  footerMain: { fontSize: 14, fontWeight: '700', color: colors.ink },
  footerSub:  { fontSize: 12, color: colors.inkFaint, marginTop: 1 },
  nextBtn: {
    backgroundColor: colors.ink, borderRadius: radius.md,
    paddingVertical: 12, paddingHorizontal: 24,
  },
  nextBtnOff: { backgroundColor: colors.inkFaint },
  nextTxt:    { color: '#fff', fontSize: 14, fontWeight: '700' },
});