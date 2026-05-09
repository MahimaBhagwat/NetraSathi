import React, { useEffect, useRef } from 'react';
import { View, Text, Animated, StyleSheet } from 'react-native';
import { EXAM_STATES } from '../hooks/useExamFlow';

const E = {
  amber:  '#F59E0B',
  green:  '#22C55E',
  blue:   '#60A5FA',
  purple: '#A78BFA',
  red:    '#EF4444',
  grey:   '#78716C',
  text:   '#F5F0EB',
  muted:  '#78716C',
};

const CFG = {
  [EXAM_STATES.LOADING]:             { color: E.blue,   label: 'Loading exam',       icon: '📋', pulse: false },
  [EXAM_STATES.QUESTION_ANNOUNCING]: { color: E.purple, label: 'Reading question',   icon: '🔊', pulse: false },
  [EXAM_STATES.QUESTION_READING]:    { color: E.purple, label: 'Listen carefully',   icon: '🔊', pulse: false },
  [EXAM_STATES.AWAITING_ANSWER]:     { color: E.amber,  label: 'Speak your answer',  icon: '🎙', pulse: true  },
  [EXAM_STATES.RECORDING]:           { color: E.amber,  label: 'Recording...',       icon: '🎙', pulse: true  },
  [EXAM_STATES.PROCESSING]:          { color: E.blue,   label: 'Processing...',      icon: '⏳', pulse: false },
  [EXAM_STATES.CONFIRMED]:           { color: E.green,  label: 'Answer saved!',      icon: '✓',  pulse: false },
  [EXAM_STATES.RE_READING]:          { color: E.purple, label: 'Repeating question', icon: '🔊', pulse: false },
  [EXAM_STATES.PROGRESS_ANNOUNCE]:   { color: E.blue,   label: 'Progress update',    icon: '📊', pulse: false },
  [EXAM_STATES.PAUSED]:              { color: E.grey,   label: 'Exam paused',        icon: '⏸', pulse: false },
  [EXAM_STATES.EXAM_COMPLETE]:       { color: E.green,  label: 'Exam complete!',     icon: '🎓', pulse: false },
  [EXAM_STATES.ERROR]:               { color: E.red,    label: 'Error occurred',     icon: '⚠', pulse: false },
};

const VoiceStatusIndicator = ({ examState, statusMessage }) => {
  const cfg      = CFG[examState] || CFG[EXAM_STATES.LOADING];
  const scale    = useRef(new Animated.Value(1)).current;
  const ring     = useRef(new Animated.Value(0)).current;
  const loopRef  = useRef(null);

  useEffect(() => {
    if (cfg.pulse) {
      loopRef.current = Animated.loop(
        Animated.sequence([
          Animated.parallel([
            Animated.timing(scale, { toValue: 1.12, duration: 700, useNativeDriver: true }),
            Animated.timing(ring,  { toValue: 1,    duration: 700, useNativeDriver: true }),
          ]),
          Animated.parallel([
            Animated.timing(scale, { toValue: 1,    duration: 700, useNativeDriver: true }),
            Animated.timing(ring,  { toValue: 0.4,  duration: 700, useNativeDriver: true }),
          ]),
        ])
      );
      loopRef.current.start();
    } else {
      if (loopRef.current) loopRef.current.stop();
      Animated.timing(scale, { toValue: 1, duration: 200, useNativeDriver: true }).start();
      Animated.timing(ring,  { toValue: 0, duration: 200, useNativeDriver: true }).start();
    }
    return () => { if (loopRef.current) loopRef.current.stop(); };
  }, [cfg.pulse, examState]);

  return (
    <View style={styles.wrap}>
      {/* Ring */}
      <Animated.View style={[
        styles.ring,
        { borderColor: cfg.color, transform: [{ scale }], opacity: ring },
      ]} />

      {/* Orb */}
      <Animated.View style={[
        styles.orb,
        { backgroundColor: cfg.color + '22', borderColor: cfg.color },
        { transform: [{ scale }] },
      ]}>
        <Text style={styles.icon}>{cfg.icon}</Text>
      </Animated.View>

      <Text style={[styles.label, { color: cfg.color }]}>{cfg.label}</Text>

      {statusMessage ? (
        <Text style={styles.msg} numberOfLines={2} accessibilityLabel={statusMessage}>
          {statusMessage}
        </Text>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', paddingVertical: 28, paddingHorizontal: 24 },
  ring: {
    position: 'absolute', width: 108, height: 108,
    borderRadius: 54, borderWidth: 2,
  },
  orb: {
    width: 80, height: 80, borderRadius: 40, borderWidth: 2,
    alignItems: 'center', justifyContent: 'center', marginBottom: 14,
  },
  icon:  { fontSize: 30 },
  label: { fontSize: 15, fontWeight: '800', letterSpacing: 0.2, marginBottom: 6 },
  msg:   { fontSize: 13, color: '#78716C', textAlign: 'center', lineHeight: 20, maxWidth: 260 },
});

export default VoiceStatusIndicator;