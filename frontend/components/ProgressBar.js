import React from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';

const E = {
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
};

const getType = (n, cur, answers, skipped) => {
  if (n === cur)                    return 'CURRENT';
  if (answers[n] !== undefined)     return 'ANSWERED';
  if (skipped.includes(n))          return 'SKIPPED';
  return 'PENDING';
};

const TYPE = {
  CURRENT:  { color: E.amber, label: 'Current'  },
  ANSWERED: { color: E.green, label: 'Answered' },
  SKIPPED:  { color: E.red,   label: 'Skipped'  },
  PENDING:  { color: E.faint, label: 'Pending'  },
};

const ProgressBar = ({ questions, currentQuestion, answers, skipped }) => {
  if (!questions?.length) return null;

  const answered = Object.keys(answers).length;
  const total    = questions.length;
  const pct      = Math.round((answered / total) * 100);

  return (
    <View style={s.wrap}>
      {/* Stats */}
      <View style={s.stats}>
        {[
          { n: answered,              l: 'Answered', c: E.green },
          { n: skipped.length,        l: 'Skipped',  c: E.red   },
          { n: Math.max(0, total - answered - (skipped?.length || 0)), 
  l: 'Pending', c: E.muted },
          { n: pct + '%',             l: 'Done',     c: E.amber },
        ].map((item, i) => (
          <View key={i} style={[s.stat, i > 0 && s.statBorder]}>
            <Text style={[s.statN, { color: item.c }]}>{item.n}</Text>
            <Text style={s.statL}>{item.l}</Text>
          </View>
        ))}
      </View>

      {/* Overall bar */}
      <View style={s.overallTrack}>
        <View style={[s.overallFill, { width: `${pct}%` }]} />
      </View>

      {/* Dots */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false}
        contentContainerStyle={s.dots}
        accessibilityLabel={`${answered} of ${total} answered`}>
        {questions.map(q => {
          const t   = getType(q.question_number, currentQuestion, answers, skipped);
          const cur = t === 'CURRENT';
          const c   = TYPE[t].color;
          return (
            <View key={q.question_number} style={s.dotWrap}
              accessible={true}
              accessibilityLabel={`Q${q.question_number}: ${TYPE[t].label}`}>
              <View style={[
                s.dot,
                { backgroundColor: c + (cur ? 'FF' : '28'), borderColor: c },
                cur && s.dotCur,
              ]}>
                {total <= 20 && (
                  <Text style={[s.dotN, { color: cur ? '#fff' : c }]}>
                    {q.question_number}
                  </Text>
                )}
              </View>
              {cur && <View style={[s.dotTick, { backgroundColor: c }]} />}
            </View>
          );
        })}
      </ScrollView>

      {/* Legend */}
      <View style={s.legend}>
        {Object.entries(TYPE).map(([k, v]) => (
          <View key={k} style={s.legendItem}>
            <View style={[s.legendDot, { backgroundColor: v.color }]} />
            <Text style={s.legendTxt}>{v.label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
};

const s = StyleSheet.create({
  wrap: {
    margin: 16, backgroundColor: E.surface,
    borderRadius: 14, borderWidth: 1, borderColor: E.border, padding: 14,
  },

  stats: { flexDirection: 'row', marginBottom: 12 },
  stat: { flex: 1, alignItems: 'center', paddingVertical: 8 },
  statBorder: { borderLeftWidth: 1, borderLeftColor: E.border },
  statN:  { fontSize: 18, fontWeight: '800', marginBottom: 2 },
  statL:  { fontSize: 10, color: E.muted, fontWeight: '600' },

  overallTrack: { height: 3, backgroundColor: E.border, borderRadius: 2, overflow: 'hidden', marginBottom: 14 },
  overallFill:  { height: 3, backgroundColor: E.amber, borderRadius: 2 },

  dots: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4, gap: 5 },
  dotWrap: { alignItems: 'center', gap: 3 },
  dot: {
    width: 28, height: 28, borderRadius: 14, borderWidth: 1.5,
    alignItems: 'center', justifyContent: 'center',
  },
  dotCur: { width: 34, height: 34, borderRadius: 17 },
  dotN:   { fontSize: 10, fontWeight: '700' },
  dotTick: { width: 4, height: 4, borderRadius: 2 },

  legend: {
    flexDirection: 'row', justifyContent: 'center',
    flexWrap: 'wrap', gap: 12, marginTop: 10,
    paddingTop: 10, borderTopWidth: 1, borderTopColor: E.border,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendDot:  { width: 7, height: 7, borderRadius: 4 },
  legendTxt:  { fontSize: 10, color: E.muted, fontWeight: '500' },
});

export default ProgressBar;