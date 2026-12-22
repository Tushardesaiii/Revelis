import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient as SvgGradient, Stop } from 'react-native-svg';

import { COLORS } from '@/theme';
import { Txt } from './Txt';

interface OccupancyRingProps {
  /** 0–100. */
  pct: number;
  size?: number;
  stroke?: number;
  centerTop: string;
  centerLabel: string;
}

/**
 * Circular capacity gauge with the signature pink→purple→blue sweep.
 * Stroke colour shifts to warning/danger as the ground fills up.
 */
export function OccupancyRing({
  pct,
  size = 220,
  stroke = 18,
  centerTop,
  centerLabel,
}: OccupancyRingProps) {
  const clamped = Math.max(0, Math.min(100, pct));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const dash = (clamped / 100) * c;

  const [g1, g2] =
    clamped >= 90
      ? [COLORS.danger, '#FF7A4F']
      : clamped >= 75
        ? [COLORS.warning, COLORS.neonPink]
        : [COLORS.neonPink, COLORS.brightBlue];

  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        <Defs>
          <SvgGradient id="occ" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={g1} />
            <Stop offset="0.5" stopColor={COLORS.royalPurple} />
            <Stop offset="1" stopColor={g2} />
          </SvgGradient>
        </Defs>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={COLORS.stroke}
          strokeWidth={stroke}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke="url(#occ)"
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${c}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <View style={styles.center}>
        <Txt variant="display" color={COLORS.textPrimary}>
          {centerTop}
        </Txt>
        <Txt variant="caption" color={COLORS.textSecondary} style={styles.label}>
          {centerLabel.toUpperCase()}
        </Txt>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  label: { letterSpacing: 1, marginTop: 2 },
});
