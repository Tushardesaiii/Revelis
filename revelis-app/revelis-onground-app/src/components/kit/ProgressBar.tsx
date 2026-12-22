import React from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

import { COLORS, GRADIENTS } from '@/theme';

interface ProgressBarProps {
  pct: number;
  height?: number;
  colors?: readonly string[];
}

/** Thin gradient-filled track; colour escalates with fill level. */
export function ProgressBar({ pct, height = 8, colors }: ProgressBarProps) {
  const clamped = Math.max(0, Math.min(100, pct));
  const fill =
    colors ??
    (clamped >= 90
      ? GRADIENTS.danger
      : clamped >= 75
        ? GRADIENTS.warning
        : GRADIENTS.neonBorder);

  return (
    <View style={[styles.track, { height, borderRadius: height / 2 }]}>
      <LinearGradient
        colors={fill as [string, string, ...string[]]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={{ width: `${clamped}%`, height: '100%', borderRadius: height / 2 }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { width: '100%', backgroundColor: COLORS.stroke, overflow: 'hidden' },
});
