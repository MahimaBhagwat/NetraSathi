import React, { useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  ActivityIndicator, ScrollView, TextInput
} from 'react-native';
import Navbar from '../components/Navbar';
import { uploadExamPaper } from '../services/api';
import { colors, spacing, radius, shadow } from '../theme';
import { dictateQuestions } from '../services/examService';

export default function AdminHomeScreen({ navigation }) {
  const [loading, setLoading]   = useState(false);
  const [status, setStatus]     = useState('');
  const [duration, setDuration] = useState('180');
  const [language, setLanguage] = useState('en');
  const [dragOver, setDragOver] = useState(false);
  const [isDictating, setIsDictating] = useState(false);
 
  const handleWebcamCapture = async () => {
    setLoading(true);
    setStatus('Capturing from webcam...');
    try {
      const response = await fetch('http://127.0.0.1:8000/ocr/capture', { method: 'POST' });
      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.detail || 'Webcam capture failed');
      }
      const result = await response.json();
      setStatus(`Captured ${result.questions.length} questions`);
      setTimeout(() => navigation.navigate('ReviewQuestions', {
        examId: result.exam_id, questions: result.questions,
        rawText: result.raw_text,
        durationMinutes: parseInt(duration, 10) || 180, language,
      }), 800);
    } catch (e) {
      setStatus(''); alert(`Webcam error: ${e.message}`);
    } finally { setLoading(false); }
  };

  const handleUpload = async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    if (!['image/jpeg','image/png','application/pdf'].includes(file.type)) {
      alert('Please upload JPG, PNG or PDF.'); return;
    }
    const dur = parseInt(duration, 10);
    if (!dur || dur < 1 || dur > 360) {
      alert('Duration must be 1–360 minutes.'); return;
    }
    setLoading(true); setStatus('Extracting questions...');
    try {
      const result = await uploadExamPaper(file, language);
      setStatus(`Extracted ${result.questions.length} questions`);
      setTimeout(() => navigation.navigate('ReviewQuestions', {
        examId: result.exam_id, questions: result.questions,
        rawText: result.raw_text, durationMinutes: dur, language,
      }), 800);
    } catch {
      setStatus(''); alert('Upload failed. Make sure the backend is running.');
    } finally { setLoading(false); }
  };

  const handleDictate = async () => {
    setIsDictating(true);
    try {
      const result = await dictateQuestions();
      navigation.navigate('ReviewQuestions', {
        examId: result.exam_id,
        questions: result.questions,
        rawText: result.raw_text,
        durationMinutes: parseInt(duration, 10) || 180,
        language,
      });
    } catch (err) {
      alert('Dictation failed. Please try again.');
    } finally {
      setIsDictating(false);
    }
  };

  const LANGUAGES = [
    { code: 'en', label: 'English', script: 'EN' },
    { code: 'hi', label: 'Hindi',   script: 'हि' },
    { code: 'mr', label: 'Marathi', script: 'म' },
  ];

  const DURATIONS = [
    { val: '60',  label: '1 hr'  },
    { val: '120', label: '2 hrs' },
    { val: '180', label: '3 hrs' },
  ];

  return (
    <View style={styles.root}>
      <Navbar navigation={navigation} currentScreen="AdminHome" />

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}>

        {/* Page title */}
        <View style={styles.titleBlock}>
          <Text style={styles.pageTitle}>New Exam Setup</Text>
          <Text style={styles.pageSub}>
            Upload a question paper — OCR extracts questions, BERT classifies them automatically.
          </Text>
        </View>

        <View style={styles.layout}>
          {/* ── LEFT: config + upload ── */}
          <View style={styles.leftCol}>

            {/* Config card */}
            <View style={styles.card}>
              <Text style={styles.cardHeading}>Exam Configuration</Text>

              {/* Duration */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>DURATION</Text>
                <View style={styles.durationRow}>
                  <TextInput
                    style={styles.durationInput}
                    value={duration}
                    onChangeText={setDuration}
                    keyboardType="numeric"
                    placeholder="180"
                    maxLength={3}
                    accessibilityLabel="Exam duration in minutes"
                  />
                  <Text style={styles.durationUnit}>min</Text>
                  <View style={styles.presets}>
                    {DURATIONS.map(d => (
                      <TouchableOpacity
                        key={d.val}
                        style={[styles.preset, duration === d.val && styles.presetOn]}
                        onPress={() => setDuration(d.val)}
                      >
                        <Text style={[styles.presetTxt, duration === d.val && styles.presetTxtOn]}>
                          {d.label}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
                <Text style={styles.fieldHint}>
                  Time warnings at 60 min, 30 min, 15 min, 5 min
                </Text>
              </View>

              {/* Language */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>EXAM LANGUAGE</Text>
                <View style={styles.langRow}>
                  {LANGUAGES.map(l => (
                    <TouchableOpacity
                      key={l.code}
                      style={[styles.langBtn, language === l.code && styles.langBtnOn]}
                      onPress={() => setLanguage(l.code)}
                      accessibilityRole="button"
                    >
                      <Text style={[styles.langScript, language === l.code && styles.langScriptOn]}>
                        {l.script}
                      </Text>
                      <Text style={[styles.langLabel, language === l.code && styles.langLabelOn]}>
                        {l.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <Text style={styles.fieldHint}>
                  Voice recognition and TTS adapt to the selected language
                </Text>
              </View>
            </View>

            {/* Upload card */}
            <View style={styles.card}>
              <Text style={styles.cardHeading}>Question Paper</Text>

              {/* File drop zone */}
              <View style={[styles.dropZone, dragOver && styles.dropZoneHover]}>
                {loading ? (
                  <View style={styles.stateCenter}>
                    <ActivityIndicator color={colors.primary} size="large" />
                    <Text style={styles.stateText}>{status}</Text>
                    <Text style={styles.stateHint}>Processing with OCR + BERT...</Text>
                  </View>
                ) : status ? (
                  <View style={styles.stateCenter}>
                    <View style={styles.successCircle}>
                      <Text style={styles.successTick}>✓</Text>
                    </View>
                    <Text style={[styles.stateText, { color: colors.success }]}>{status}</Text>
                    <Text style={styles.stateHint}>Redirecting to review...</Text>
                  </View>
                ) : (
                  <View style={styles.stateCenter}>
                    <View style={styles.uploadIcon}>
                      <Text style={styles.uploadArrow}>↑</Text>
                    </View>
                    <Text style={styles.dropTitle}>Drop file or click to browse</Text>
                    <Text style={styles.dropHint}>JPG · PNG · PDF &nbsp;·&nbsp; Max 10 MB</Text>
                  </View>
                )}
                {!loading && (
                  <input type="file" accept=".jpg,.jpeg,.png,.pdf"
                    onChange={handleUpload}
                    style={{ position:'absolute', inset:0, opacity:0, cursor:'pointer' }}
                  />
                )}
              </View>

              {/* OR divider */}
              <View style={styles.divider}>
                <View style={styles.dividerLine} />
                <Text style={styles.dividerText}>or</Text>
                <View style={styles.dividerLine} />
              </View>

              {/* Dictate button */}
              <TouchableOpacity
                style={[styles.camBtn, isDictating && styles.cardActive]}
                onPress={handleDictate}
                disabled={isDictating || loading}
                accessibilityRole="button"
              >
                <Text style={styles.camIcon}>{isDictating ? '🔴' : '🎙️'}</Text>
                <Text style={styles.camText}>
                  {isDictating ? 'Listening... Speak your questions' : 'Dictate Questions'}
                </Text>
                {isDictating && (
                  <ActivityIndicator color={colors.primary} style={{ marginLeft: 8 }} />
                )}
              </TouchableOpacity>

              {/* OR divider */}
              <View style={styles.divider}>
                <View style={styles.dividerLine} />
                <Text style={styles.dividerText}>or</Text>
                <View style={styles.dividerLine} />
              </View>

              {/* Webcam button */}
              <TouchableOpacity
                style={[styles.camBtn, loading && styles.btnOff]}
                onPress={handleWebcamCapture}
                disabled={loading}
                accessibilityRole="button"
              >
                <Text style={styles.camIcon}>📷</Text>
                <Text style={styles.camText}>Capture from Webcam</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* ── RIGHT: workflow ── */}
          <View style={styles.rightCol}>
            <View style={styles.card}>
              <Text style={styles.cardHeading}>Workflow</Text>
              {[
                { n:'01', emoji:'📐', title:'Configure',    body:'Set exam duration and language' },
                { n:'02', emoji:'📄', title:'Upload Paper', body:'Photo or PDF of question paper' },
                { n:'03', emoji:'🔍', title:'Review OCR',   body:'Verify extracted questions' },
                { n:'04', emoji:'🗝', title:'Answer Key',   body:'Enter correct answers per question' },
                { n:'05', emoji:'🎙', title:'Student Exam', body:'Fully voice-driven exam session' },
              ].map((s, i, arr) => (
                <View key={s.n} style={styles.workRow}>
                  <View style={styles.workLeft}>
                    <View style={[styles.workCircle, i === 0 && styles.workCircleActive]}>
                      <Text style={[styles.workN, i === 0 && styles.workNActive]}>{s.n}</Text>
                    </View>
                    {i < arr.length - 1 && <View style={styles.workLine} />}
                  </View>
                  <View style={styles.workBody}>
                    <View style={styles.workTitleRow}>
                      <Text style={styles.workEmoji}>{s.emoji}</Text>
                      <Text style={styles.workTitle}>{s.title}</Text>
                    </View>
                    <Text style={styles.workBody2}>{s.body}</Text>
                  </View>
                </View>
              ))}
            </View>

            {/* Tech stack pills */}
            <View style={styles.techCard}>
              <Text style={styles.techTitle}>Powered by</Text>
              <View style={styles.techPills}>
                {['Tesseract OCR','BERT','Whisper STT','pyttsx3 TTS'].map(t => (
                  <View key={t} style={styles.techPill}>
                    <Text style={styles.techPillText}>{t}</Text>
                  </View>
                ))}
              </View>
            </View>
          </View>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root:    { flex: 1, backgroundColor: colors.background },
  scroll:  { flex: 1 },
  content: { padding: spacing.lg, maxWidth: 1080, alignSelf: 'center', width: '100%' },

  titleBlock:  { marginBottom: spacing.lg, paddingBottom: spacing.lg, borderBottomWidth: 1, borderBottomColor: colors.border },
  pageTitle:   { fontSize: 28, fontWeight: '800', color: colors.ink, letterSpacing: -0.8, marginBottom: 6 },
  pageSub:     { fontSize: 14, color: colors.inkLight, lineHeight: 22, maxWidth: 520 },

  layout:   { flexDirection: 'row', gap: spacing.lg, alignItems: 'flex-start', flexWrap: 'wrap' },
  leftCol:  { flex: 1.3, minWidth: 300, gap: spacing.md },
  rightCol: { flex: 1, minWidth: 260, gap: spacing.md },

  card: {
    backgroundColor: colors.surface,
    borderRadius:    radius.lg,
    padding:         spacing.lg,
    borderWidth:     1,
    borderColor:     colors.border,
    ...shadow.sm,
  },
  cardHeading: {
    fontSize:     13,
    fontWeight:   '800',
    color:        colors.inkFaint,
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginBottom:  spacing.md,
    paddingBottom: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },

  fieldGroup: { marginBottom: spacing.md },
  fieldLabel: {
    fontSize:     10,
    fontWeight:   '700',
    color:        colors.inkFaint,
    letterSpacing: 1,
    marginBottom:  8,
  },
  fieldHint: { fontSize: 11, color: colors.inkFaint, marginTop: 6, lineHeight: 16 },

  durationRow:  { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  durationInput: {
    width:           64,
    height:          44,
    borderWidth:     2,
    borderColor:     colors.primary,
    borderRadius:    radius.md,
    fontSize:        20,
    fontWeight:      '800',
    color:           colors.primary,
    textAlign:       'center',
    backgroundColor: colors.primaryLight,
  },
  durationUnit: { fontSize: 13, color: colors.inkLight, fontWeight: '600' },
  presets: { flexDirection: 'row', gap: 6 },
  preset: {
    paddingHorizontal: 12, paddingVertical: 7,
    borderRadius: radius.sm, borderWidth: 1,
    borderColor: colors.border, backgroundColor: colors.background,
  },
  presetOn:    { backgroundColor: colors.ink, borderColor: colors.ink },
  presetTxt:   { fontSize: 12, fontWeight: '600', color: colors.inkLight },
  presetTxtOn: { color: '#fff' },

  langRow: { flexDirection: 'row', gap: 8 },
  langBtn: {
    flex: 1, paddingVertical: 10,
    borderRadius: radius.md, borderWidth: 1.5,
    borderColor: colors.border, backgroundColor: colors.background,
    alignItems: 'center', gap: 2,
  },
  langBtnOn:    { backgroundColor: colors.primaryLight, borderColor: colors.primary },
  langScript:   { fontSize: 16, fontWeight: '700', color: colors.inkLight },
  langScriptOn: { color: colors.primary },
  langLabel:    { fontSize: 11, fontWeight: '600', color: colors.inkFaint },
  langLabelOn:  { color: colors.primaryDark },

  dropZone: {
    borderWidth:     2,
    borderColor:     colors.inkGhost,
    borderStyle:     'dashed',
    borderRadius:    radius.md,
    minHeight:       180,
    alignItems:      'center',
    justifyContent:  'center',
    backgroundColor: colors.surfaceWarm,
    position:        'relative',
    overflow:        'hidden',
  },
  dropZoneHover: { borderColor: colors.primary, backgroundColor: colors.primaryLight },
  stateCenter:   { alignItems: 'center', gap: 8, padding: spacing.lg },
  stateText:     { fontSize: 14, fontWeight: '700', color: colors.ink },
  stateHint:     { fontSize: 12, color: colors.inkFaint },
  successCircle: {
    width: 48, height: 48, borderRadius: 24,
    backgroundColor: colors.success, alignItems: 'center', justifyContent: 'center',
  },
  successTick:   { color: '#fff', fontSize: 22, fontWeight: '800' },
  uploadIcon: {
    width: 52, height: 52, borderRadius: 26,
    backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center',
    marginBottom: 6,
  },
  uploadArrow: { color: '#fff', fontSize: 24, fontWeight: '800' },
  dropTitle:   { fontSize: 14, fontWeight: '700', color: colors.ink },
  dropHint:    { fontSize: 12, color: colors.inkFaint },

  divider:     { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: spacing.md },
  dividerLine: { flex: 1, height: 1, backgroundColor: colors.border },
  dividerText: { fontSize: 11, color: colors.inkFaint, fontWeight: '600' },

  camBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    borderWidth: 1.5, borderColor: colors.ink, borderRadius: radius.md,
    paddingVertical: 12, backgroundColor: colors.surface,
  },
  btnOff:   { opacity: 0.4 },
  camIcon:  { fontSize: 16 },
  camText:  { fontSize: 13, fontWeight: '700', color: colors.ink },

  cardActive: {
    borderColor: colors.primary,
    borderWidth: 2,
    backgroundColor: colors.primaryLight,
  },

  workRow: { flexDirection: 'row', gap: 14, minHeight: 54 },
  workLeft: { alignItems: 'center', width: 22 },
  workCircle: {
    width: 22, height: 22, borderRadius: 11,
    borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.background,
    alignItems: 'center', justifyContent: 'center',
  },
  workCircleActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  workN:       { fontSize: 9, fontWeight: '800', color: colors.inkFaint },
  workNActive: { color: '#fff' },
  workLine:    { flex: 1, width: 1.5, backgroundColor: colors.border, marginVertical: 3 },
  workBody:    { flex: 1, paddingBottom: 14 },
  workTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 2 },
  workEmoji:   { fontSize: 14 },
  workTitle:   { fontSize: 13, fontWeight: '700', color: colors.ink },
  workBody2:   { fontSize: 12, color: colors.inkLight, lineHeight: 18 },

  techCard: {
    backgroundColor: colors.surfaceWarm,
    borderRadius: radius.lg, borderWidth: 1,
    borderColor: colors.border, padding: spacing.md,
  },
  techTitle: { fontSize: 10, fontWeight: '700', color: colors.inkFaint, letterSpacing: 0.8, marginBottom: 10 },
  techPills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  techPill: {
    backgroundColor: colors.surface, borderRadius: radius.xs,
    borderWidth: 1, borderColor: colors.border,
    paddingHorizontal: 8, paddingVertical: 4,
  },
  techPillText: { fontSize: 11, fontWeight: '600', color: colors.inkMid },
});