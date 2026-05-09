import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { colors, spacing, shadow } from '../theme';

export default function Navbar({ navigation, currentScreen }) {
  const steps = [
    { label: 'Upload',   screen: 'AdminHome',       n: 1 },
    { label: 'Review',   screen: 'ReviewQuestions', n: 2 },
    { label: 'Answer Key', screen: 'AnswerKey',     n: 3 },
  ];

  const activeStep = steps.find(s => s.screen === currentScreen)?.n || 1;

  return (
    <View style={styles.bar}>
      {/* Wordmark */}
      <TouchableOpacity
        onPress={() => navigation.navigate('AdminHome')}
        style={styles.wordmark}
        accessibilityRole="button"
        accessibilityLabel="NetraSathi home"
      >
        <View style={styles.logoSquare}>
          <Text style={styles.logoLetter}>N</Text>
        </View>
        <View>
          <Text style={styles.logoName}>NetraSathi</Text>
          <Text style={styles.logoSub}>ADMIN PORTAL</Text>
        </View>
      </TouchableOpacity>

      {/* Step pipeline */}
      <View style={styles.pipeline}>
        {steps.map((step, idx) => {
          const done    = step.n < activeStep;
          const active  = step.n === activeStep;
          const locked  = step.n > activeStep;

          return (
            <React.Fragment key={step.screen}>
              {idx > 0 && (
                <View style={[styles.pipe, done && styles.pipeDone]} />
              )}
              <TouchableOpacity
                style={styles.stepWrap}
                onPress={() => done && step.screen === 'AdminHome' && navigation.navigate('AdminHome')}
                disabled={locked}
              >
                <View style={[
                  styles.stepCircle,
                  active && styles.stepCircleActive,
                  done   && styles.stepCircleDone,
                ]}>
                  {done
                    ? <Text style={styles.stepCheck}>✓</Text>
                    : <Text style={[styles.stepN, active && styles.stepNActive]}>{step.n}</Text>
                  }
                </View>
                <Text style={[
                  styles.stepLabel,
                  active && styles.stepLabelActive,
                  done   && styles.stepLabelDone,
                  locked && styles.stepLabelLocked,
                ]}>
                  {step.label}
                </Text>
              </TouchableOpacity>
            </React.Fragment>
          );
        })}
      </View>

      {/* Status */}
      <View style={styles.badge}>
        <View style={styles.dot} />
        <Text style={styles.badgeText}>Live</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    height:            60,
    backgroundColor:   colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    flexDirection:     'row',
    alignItems:        'center',
    paddingHorizontal: spacing.lg,
    zIndex:            200,
    ...shadow.xs,
  },

  wordmark: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           10,
    marginRight:   36,
  },
  logoSquare: {
    width:           34,
    height:          34,
    borderRadius:    8,
    backgroundColor: colors.primary,
    alignItems:      'center',
    justifyContent:  'center',
  },
  logoLetter: {
    color:      '#fff',
    fontSize:   18,
    fontWeight: '800',
    letterSpacing: -1,
  },
  logoName: {
    fontSize:   15,
    fontWeight: '800',
    color:      colors.ink,
    letterSpacing: -0.4,
    lineHeight: 18,
  },
  logoSub: {
    fontSize:   9,
    fontWeight: '700',
    color:      colors.inkFaint,
    letterSpacing: 1.2,
    lineHeight: 13,
  },

  pipeline: {
    flexDirection: 'row',
    alignItems:    'center',
    flex:          1,
  },
  pipe: {
    height:          1,
    width:           28,
    backgroundColor: colors.border,
    marginHorizontal: 2,
  },
  pipeDone: {
    backgroundColor: colors.primary,
  },
  stepWrap: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           6,
    paddingVertical: 4,
    paddingHorizontal: 6,
  },
  stepCircle: {
    width:           22,
    height:          22,
    borderRadius:    11,
    borderWidth:     1.5,
    borderColor:     colors.border,
    backgroundColor: colors.background,
    alignItems:      'center',
    justifyContent:  'center',
  },
  stepCircleActive: {
    backgroundColor: colors.primary,
    borderColor:     colors.primary,
  },
  stepCircleDone: {
    backgroundColor: colors.successLight,
    borderColor:     colors.success,
  },
  stepN:       { fontSize: 10, fontWeight: '700', color: colors.inkFaint },
  stepNActive: { color: '#fff' },
  stepCheck:   { fontSize: 10, fontWeight: '800', color: colors.success },
  stepLabel: {
    fontSize:  12,
    fontWeight: '600',
    color:     colors.inkFaint,
  },
  stepLabelActive: { color: colors.primary },
  stepLabelDone:   { color: colors.success },
  stepLabelLocked: { opacity: 0.4 },

  badge: {
    flexDirection:   'row',
    alignItems:      'center',
    gap:             5,
    backgroundColor: colors.successLight,
    borderRadius:    20,
    paddingHorizontal: 10,
    paddingVertical:   5,
    marginLeft:      12,
  },
  dot: {
    width:           6,
    height:          6,
    borderRadius:    3,
    backgroundColor: colors.success,
  },
  badgeText: {
    fontSize:   11,
    fontWeight: '700',
    color:      colors.successDark,
    letterSpacing: 0.3,
  },
});
