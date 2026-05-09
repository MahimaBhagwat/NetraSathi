import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { colors, spacing, radius, shadow } from '../theme';

export default function AdminQuestionCard({ question, onUpdate }) {
  const [editing, setEditing] = useState(false);
  const [text, setText]       = useState(question.question_text);
  const isMCQ = question.question_type === 'MCQ';

  const handleTypeToggle = () =>
    onUpdate({ ...question, question_type: isMCQ ? 'descriptive' : 'MCQ' });

  const handleSave = () => {
    onUpdate({ ...question, question_text: text });
    setEditing(false);
  };

  return (
    <View style={styles.card}>
      <View style={[styles.accent, isMCQ ? styles.accentMCQ : styles.accentDesc]} />

      <View style={styles.body}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Text style={styles.qLabel}>Q{question.question_number}</Text>
            <View style={[styles.typePill, isMCQ ? styles.pillMCQ : styles.pillDesc]}>
              <Text style={[styles.pillTxt, isMCQ ? styles.pillMCQTxt : styles.pillDescTxt]}>
                {isMCQ ? 'Multiple Choice' : 'Descriptive'}
              </Text>
            </View>
          </View>
          <TouchableOpacity style={styles.switchBtn} onPress={handleTypeToggle}
            accessibilityRole="button" accessibilityLabel="Switch question type">
            <Text style={styles.switchTxt}>⇄ Switch</Text>
          </TouchableOpacity>
        </View>

        {/* Body */}
        {editing ? (
          <View style={styles.editBlock}>
            <TextInput
              style={styles.textInput}
              value={text}
              onChangeText={setText}
              multiline autoFocus
              accessibilityLabel="Edit question text"
            />
            <View style={styles.editRow}>
              <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
                <Text style={styles.saveTxt}>Save</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.cancelBtn}
                onPress={() => { setText(question.question_text); setEditing(false); }}>
                <Text style={styles.cancelTxt}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <TouchableOpacity style={styles.textBlock} onPress={() => setEditing(true)}
            accessibilityRole="button" accessibilityLabel="Tap to edit question">
            <Text style={styles.qText}>{question.question_text}</Text>
            <View style={styles.editHint}>
              <Text style={styles.editHintTxt}>✏  Tap to edit</Text>
            </View>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection:   'row',
    backgroundColor: colors.surface,
    borderRadius:    radius.lg,
    marginBottom:    spacing.md,
    borderWidth:     1,
    borderColor:     colors.border,
    overflow:        'hidden',
    ...shadow.sm,
  },
  accent:     { width: 4 },
  accentMCQ:  { backgroundColor: '#16A34A' },
  accentDesc: { backgroundColor: '#D97706' },

  body:   { flex: 1, padding: spacing.md },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },

  qLabel: { fontSize: 13, fontWeight: '800', color: colors.ink, letterSpacing: 0.5 },

  typePill:    { paddingHorizontal: 10, paddingVertical: 3, borderRadius: radius.full },
  pillMCQ:     { backgroundColor: '#DCFCE7' },
  pillDesc:    { backgroundColor: '#FEF3C7' },
  pillTxt:     { fontSize: 11, fontWeight: '700' },
  pillMCQTxt:  { color: '#14532D' },
  pillDescTxt: { color: '#92400E' },

  switchBtn: {
    paddingHorizontal: 10, paddingVertical: 5,
    borderRadius: radius.sm, borderWidth: 1,
    borderColor: colors.border, backgroundColor: colors.background,
  },
  switchTxt: { fontSize: 11, fontWeight: '700', color: colors.inkLight },

  textBlock: {
    backgroundColor: colors.surfaceWarm,
    borderRadius:    radius.sm,
    padding:         12,
    borderWidth:     1,
    borderColor:     colors.border,
  },
  qText:       { fontSize: 14, color: colors.ink, lineHeight: 22, fontWeight: '500', marginBottom: 8 },
  editHint:    { flexDirection: 'row', alignItems: 'center' },
  editHintTxt: { fontSize: 11, color: colors.inkFaint, fontWeight: '500' },

  editBlock: { gap: 8 },
  textInput: {
    borderWidth: 2, borderColor: colors.primary,
    borderRadius: radius.sm, padding: 12,
    fontSize: 14, color: colors.ink,
    minHeight: 90, backgroundColor: colors.primaryLight, lineHeight: 22,
  },
  editRow:   { flexDirection: 'row', gap: 8 },
  saveBtn:   { backgroundColor: colors.primary, paddingVertical: 8, paddingHorizontal: 20, borderRadius: radius.sm },
  saveTxt:   { color: '#fff', fontWeight: '700', fontSize: 13 },
  cancelBtn: {
    backgroundColor: colors.background, paddingVertical: 8, paddingHorizontal: 20,
    borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border,
  },
  cancelTxt: { color: colors.inkLight, fontSize: 13, fontWeight: '600' },
});