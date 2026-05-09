import React, { useEffect, useRef } from 'react';
import { View, Text, Animated, StyleSheet } from 'react-native';
import { EXAM_STATES } from '../hooks/useExamFlow';

const pad = n => String(Math.max(0, n)).padStart(2, '0');

const fmt = s => {
  if (s <= 0) return '00:00:00';
  return `${pad(Math.floor(s/3600))}:${pad(Math.floor((s%3600)/60))}:${pad(s%60)}`;
};

const fmtShort = s => {
  if (s <= 0) return '0:00';
  return `${Math.floor(s/60)}:${pad(s%60)}`;
};

const barColor = s => {
  const p = s / 90;
  if (p > 0.6) return '#22C55E';
  if (p > 0.3) return '#F59E0B';
  return '#EF4444';
};

const timerColor = s => {
  if (s <= 300) return '#EF4444';
  if (s <= 900) return '#F59E0B';
  return '#F5F0EB';
};

const ExamTimer = ({ totalTimeLeft, questionTimeLeft, examState }) => {
  const barW = useRef(new Animated.Value(1)).current;

  const showBar = [
    EXAM_STATES.AWAITING_ANSWER,
    EXAM_STATES.RECORDING,
    EXAM_STATES.RE_READING,
  ].includes(examState);

  useEffect(() => {
    if (!showBar) return;
    Animated.timing(barW, {
      toValue: Math.max(0, questionTimeLeft / 90),
      duration: 700, useNativeDriver: false,
    }).start();
  }, [questionTimeLeft, showBar]);

  const bc = barColor(questionTimeLeft);
  const tc = timerColor(totalTimeLeft);

  return (
    <View style={s.wrap}>
      <Text style={[s.timer, { color: tc }]}
        accessibilityLabel={`Time remaining: ${fmt(totalTimeLeft)}`}>
        {fmt(totalTimeLeft)}
      </Text>

      {showBar && (
        <View style={s.barWrap}>
          <View style={s.barRow}>
            <Text style={s.barLabel}>Response</Text>
            <Text style={[s.barTime, { color: bc }]}>{fmtShort(questionTimeLeft)}</Text>
          </View>
          <View style={s.track}>
            <Animated.View style={[s.fill, {
              backgroundColor: bc,
              width: barW.interpolate({ inputRange: [0,1], outputRange: ['0%','100%'] }),
            }]} />
          </View>
        </View>
      )}
    </View>
  );
};

const s = StyleSheet.create({
  wrap:     { alignItems: 'flex-end' },
  timer:    { fontSize: 20, fontWeight: '800', fontVariant: ['tabular-nums'], letterSpacing: 1 },
  barWrap:  { marginTop: 5, width: 124 },
  barRow:   { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 3 },
  barLabel: { fontSize: 9, color: '#78716C', fontWeight: '600' },
  barTime:  { fontSize: 9, fontWeight: '800', fontVariant: ['tabular-nums'] },
  track:    { height: 4, backgroundColor: '#3C3633', borderRadius: 2, overflow: 'hidden' },
  fill:     { height: 4, borderRadius: 2 },
});

export default ExamTimer;