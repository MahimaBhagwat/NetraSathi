import React, { useEffect, useRef } from 'react';
import { View, Text, Animated, StyleSheet } from 'react-native';
import { EXAM_STATES } from '../hooks/useExamFlow';

const E = {
  card:   '#292524',
  border: '#3C3633',
  text:   '#F5F0EB',
  muted:  '#78716C',
  amber:  '#F59E0B',
  green:  '#22C55E',
  purple: '#A78BFA',
  blue:   '#60A5FA',
};

const QuestionCard = ({ question, currentIndex, totalQuestions, examState }) => {
  const fade  = useRef(new Animated.Value(0)).current;
  const slide = useRef(new Animated.Value(20)).current;

  useEffect(() => {
    if (!question) return;
    fade.setValue(0); slide.setValue(20);
    Animated.parallel([
      Animated.timing(fade,  { toValue: 1, duration: 300, useNativeDriver: true }),
      Animated.timing(slide, { toValue: 0, duration: 300, useNativeDriver: true }),
    ]).start();
  }, [question?.question_number]);

  if (!question) return null;

  const isReading = [
    EXAM_STATES.QUESTION_READING,
    EXAM_STATES.QUESTION_ANNOUNCING,
    EXAM_STATES.RE_READING,
  ].includes(examState);

  const isMCQ = question.question_type === 'MCQ';

  return (
    <Animated.View
      style={[
        styles.card,
        isReading && styles.cardReading,
        { opacity: fade, transform: [{ translateY: slide }] },
      ]}
      accessible={true}
      accessibilityRole="text"
      accessibilityLabel={`Question ${question.question_number} of ${totalQuestions}. ${question.question_text}`}
    >
      {/* Top row */}
      <View style={styles.topRow}>
        <Text style={styles.fraction}>
          <Text style={styles.qNum}>{question.question_number}</Text>
          <Text style={styles.qTotal}> / {totalQuestions}</Text>
        </Text>
        <View style={[styles.badge, isMCQ ? styles.badgeMCQ : styles.badgeDesc]}>
          <Text style={[styles.badgeTxt, isMCQ ? styles.badgeMCQTxt : styles.badgeDescTxt]}>
            {isMCQ ? 'MCQ' : 'Descriptive'}
          </Text>
        </View>
      </View>

      {/* Question text */}
      <Text style={styles.qText}>{question.question_text}</Text>

      {/* Reading indicator */}
      {isReading && (
        <View style={styles.readingRow}>
          <View style={styles.readingDot} />
          <Text style={styles.readingTxt}>Reading aloud...</Text>
        </View>
      )}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 16, marginTop: 16,
    backgroundColor:  E.card,
    borderRadius:     16, padding: 22,
    borderWidth:      1, borderColor: E.border,
    borderLeftWidth:  4, borderLeftColor: E.amber,
  },
  cardReading: { borderLeftColor: E.purple },

  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  fraction: {},
  qNum:     { fontSize: 24, fontWeight: '800', color: E.amber, letterSpacing: -0.5 },
  qTotal:   { fontSize: 16, fontWeight: '500', color: E.muted },

  badge:        { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  badgeMCQ:     { backgroundColor: 'rgba(34,197,94,0.12)' },
  badgeDesc:    { backgroundColor: 'rgba(245,158,11,0.12)' },
  badgeTxt:     { fontSize: 11, fontWeight: '700', letterSpacing: 0.3 },
  badgeMCQTxt:  { color: E.green },
  badgeDescTxt: { color: E.amber },

  qText: { fontSize: 20, fontWeight: '600', color: E.text, lineHeight: 32 },

  readingRow: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    marginTop: 16, paddingTop: 14,
    borderTopWidth: 1, borderTopColor: E.border,
  },
  readingDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: E.purple },
  readingTxt: { fontSize: 12, color: E.purple, fontWeight: '600' },
});

export default QuestionCard;