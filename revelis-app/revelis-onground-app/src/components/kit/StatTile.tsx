import React from 'react';
import { StyleSheet, View } from 'react-native';

import { COLORS, SPACING } from '@/theme';
import { GlassCard } from './GlassCard';
import { Txt } from './Txt';

interface StatTileProps {
  label: string;
  value: string | number;
  hint?: string;
  accent?: string;
  icon?: React.ReactNode;
}

/** A single KPI cell used across the occupancy + gate dashboards. */
export function StatTile({ label, value, hint, accent = COLORS.textPrimary, icon }: StatTileProps) {
  return (
    <GlassCard hasBorder={false} style={styles.card}>
      <View style={styles.headRow}>
        <Txt variant="label" color={COLORS.mutedText} style={styles.label}>
          {label.toUpperCase()}
        </Txt>
        {icon}
      </View>
      <Txt variant="sectionTitle" color={accent} style={styles.value}>
        {value}
      </Txt>
      {hint ? (
        <Txt variant="caption" color={COLORS.textSecondary}>
          {hint}
        </Txt>
      ) : null}
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { padding: SPACING.lg, borderWidth: 1, borderColor: COLORS.stroke, flex: 1, gap: 2 },
  headRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  label: { letterSpacing: 0.6 },
  value: { marginTop: 4 },
});
