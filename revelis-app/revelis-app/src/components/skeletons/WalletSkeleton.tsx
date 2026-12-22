// Wallet skeleton (app/wallet.tsx). Mirrors the hero balance card, the
// "This month" stats card, and a few transaction rows so the balance/tx values
// don't pop in over mock placeholders on first load.

import React from 'react';
import { View, StyleSheet, Dimensions } from 'react-native';
import { COLORS, SPACING, RADIUS } from '@/constants/theme';
import { SCREEN_PADDING } from '@/constants/layout';
import { Skeleton, SkeletonCircle } from '@/components/ui/Skeleton';
import * as rs from '@/lib/responsive';

const CARD_W = Dimensions.get('window').width - SCREEN_PADDING * 2;

function TxRowSkeleton() {
  return (
    <View style={styles.txCard}>
      <SkeletonCircle size={rs.ms(40)} raised style={{ marginRight: SPACING.md }} />
      <View style={styles.txInfo}>
        <Skeleton width="60%" height={13} radius={6} raised />
        <Skeleton width="35%" height={11} radius={5} raised style={{ marginTop: rs.ms(7) }} />
      </View>
      <View style={styles.txAmountCol}>
        <Skeleton width={54} height={13} radius={6} raised />
        <Skeleton width={72} height={10} radius={5} raised style={{ marginTop: rs.ms(7) }} />
      </View>
    </View>
  );
}

export function WalletSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <View>
      {/* Hero balance card */}
      <View style={styles.hero}>
        <View style={{ flex: 1 }}>
          <Skeleton width={90} height={11} radius={5} raised />
          <Skeleton width={150} height={38} radius={10} raised style={{ marginTop: rs.ms(8) }} />
          <Skeleton width={110} height={11} radius={5} raised style={{ marginTop: rs.ms(8) }} />
        </View>
        <Skeleton width={96} height={40} radius={RADIUS.button} raised />
      </View>

      {/* Quick Add row */}
      <Skeleton width={70} height={11} radius={5} style={{ marginTop: SPACING.lg, marginBottom: SPACING.sm }} />
      <View style={styles.quickAddRow}>
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} width={64} height={32} radius={RADIUS.full} />
        ))}
      </View>

      {/* This month stats card */}
      <View style={styles.statsCard}>
        <Skeleton width={90} height={11} radius={5} />
        <View style={styles.statsRow}>
          <View style={{ gap: SPACING.sm }}>
            <Skeleton width={120} height={13} radius={6} />
            <Skeleton width={120} height={13} radius={6} />
          </View>
          <SkeletonCircle size={rs.ms(76)} />
        </View>
      </View>

      {/* Transactions header */}
      <Skeleton width={110} height={11} radius={5} style={{ marginTop: SPACING.xl, marginBottom: SPACING.md }} />

      {/* Filter chips */}
      <View style={styles.filterRow}>
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} width={72} height={32} radius={RADIUS.full} />
        ))}
      </View>

      {/* Transaction rows */}
      <Skeleton width={60} height={11} radius={5} style={{ marginBottom: SPACING.sm }} />
      {Array.from({ length: rows }).map((_, i) => (
        <TxRowSkeleton key={i} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: CARD_W,
    borderRadius: rs.ms(24),
    backgroundColor: COLORS.glassCard,
    borderWidth: 1,
    borderColor: COLORS.stroke,
    paddingVertical: SPACING.xl,
    paddingHorizontal: SPACING.xl,
    gap: SPACING.md,
  },
  statsCard: {
    backgroundColor: COLORS.glassCard,
    borderWidth: 1,
    borderColor: COLORS.stroke,
    borderRadius: RADIUS.card,
    padding: SPACING.lg,
    marginTop: SPACING.lg,
    gap: SPACING.md,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  quickAddRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  filterRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginBottom: SPACING.lg,
  },
  txCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.glassCard,
    borderWidth: 1,
    borderColor: COLORS.stroke,
    borderRadius: RADIUS.card,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    marginBottom: SPACING.sm,
  },
  txInfo: {
    flex: 1,
    marginRight: SPACING.md,
  },
  txAmountCol: {
    alignItems: 'flex-end',
  },
});

export default WalletSkeleton;
