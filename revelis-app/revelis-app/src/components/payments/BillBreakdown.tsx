// Pricing breakdown (Blinkit/Swiggy-style). Renders a list of signed bill rows
// — charges, discounts, waived fees, info lines — then the emphasised total.
//
// Correctness contract: the `total` is passed in by the parent and is always
// the amount that will actually be charged. Fees/discounts are modelled as rows
// that net out, so the breakdown can show savings without ever desyncing from
// the real charge.

import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Text } from '@/components/ui/AppText';
import Animated, { LinearTransition } from 'react-native-reanimated';
import { Check } from 'lucide-react-native';
import { COLORS, TYPOGRAPHY, FONTS, SPACING, RADIUS } from '@/constants/theme';
import { Skeleton } from './Skeleton';
import type { BillRow } from './types';
import * as rs from '@/lib/responsive';

interface BillBreakdownProps {
  rows: BillRow[];
  total: number;
  totalLabel?: string;
  savingsLabel?: string;
  loading?: boolean;
  formatPrice: (n: number) => string;
}

export function BillBreakdown({
  rows,
  total,
  totalLabel = 'To pay',
  savingsLabel,
  loading,
  formatPrice,
}: BillBreakdownProps) {
  if (loading) {
    return (
      <View style={styles.card}>
        {[0, 1, 2].map((i) => (
          <View key={i} style={styles.row}>
            <Skeleton width="40%" height={13} />
            <Skeleton width={52} height={13} />
          </View>
        ))}
        <View style={styles.divider} />
        <View style={styles.row}>
          <Skeleton width="30%" height={18} />
          <Skeleton width={70} height={20} />
        </View>
      </View>
    );
  }

  return (
    <Animated.View layout={LinearTransition.springify()} style={styles.card}>
      {rows.map((r) => (
        <View key={r.key} style={styles.row} accessibilityRole="text">
          <Text style={styles.label}>{r.label}</Text>
          {r.freeLabel ? (
            <View style={styles.valueWrap}>
              {typeof r.strikeFrom === 'number' ? (
                <Text style={styles.strike}>{formatPrice(r.strikeFrom)}</Text>
              ) : null}
              <Text style={styles.free}>{r.freeLabel}</Text>
            </View>
          ) : r.amount === null ? null : (
            <Text style={[styles.value, r.kind === 'discount' && styles.discount]}>
              {r.kind === 'discount' ? '− ' : ''}{formatPrice(Math.abs(r.amount))}
            </Text>
          )}
        </View>
      ))}

      <View style={styles.divider} />

      <View style={styles.row}>
        <Text style={styles.totalLabel}>{totalLabel}</Text>
        <Text style={styles.totalValue}>{formatPrice(total)}</Text>
      </View>

      {savingsLabel ? (
        <View style={styles.savingBanner}>
          <Check size={rs.ms(13)} color={COLORS.success} />
          <Text style={styles.savingText}>{savingsLabel}</Text>
        </View>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.glassCard,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    borderColor: COLORS.stroke,
    padding: SPACING.lg,
  },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.md },
  label: { ...TYPOGRAPHY.bodySmall, color: COLORS.textSecondary },
  valueWrap: { flexDirection: 'row', alignItems: 'center', gap: rs.ms(8) },
  value: { ...TYPOGRAPHY.bodySmall, fontFamily: FONTS.medium, color: COLORS.textPrimary },
  discount: { color: COLORS.success, fontFamily: FONTS.semiBold, fontWeight: '700' },
  strike: { ...TYPOGRAPHY.caption, color: COLORS.mutedText, textDecorationLine: 'line-through' },
  free: { ...TYPOGRAPHY.bodySmall, fontFamily: FONTS.semiBold, fontWeight: '700', color: COLORS.success },
  divider: { height: rs.ms(1), backgroundColor: COLORS.stroke, marginBottom: SPACING.md },
  totalLabel: { ...TYPOGRAPHY.body, fontFamily: FONTS.semiBold, fontWeight: '700', color: COLORS.textPrimary },
  totalValue: { ...TYPOGRAPHY.title, fontSize: rs.fs(20), fontFamily: FONTS.semiBold, fontWeight: '700', color: COLORS.textPrimary },
  savingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs.ms(6),
    backgroundColor: 'rgba(50,232,117,0.1)',
    borderRadius: RADIUS.chip,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    marginTop: SPACING.md,
  },
  savingText: { ...TYPOGRAPHY.caption, fontFamily: FONTS.medium, color: COLORS.success },
});

export default BillBreakdown;
