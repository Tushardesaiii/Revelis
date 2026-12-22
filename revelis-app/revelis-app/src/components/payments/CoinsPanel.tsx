import React from 'react';
import { View, Pressable, StyleSheet, ActivityIndicator } from 'react-native';
import { Text } from '@/components/ui/AppText';
import Animated, { FadeIn } from 'react-native-reanimated';
import { Coins, Plus, AlertTriangle } from 'lucide-react-native';
import { COLORS, FONTS, SPACING, RADIUS } from '@/constants/theme';
import {
  COINS_LABEL,
  formatCoins,
  coinShortfall,
  hasEnoughCoins,
} from '@/lib/coins';
import * as rs from '@/lib/responsive';

interface CoinsPanelProps {
  /** Coins the user holds right now. */
  balance: number;
  /** Coins this booking will cost. */
  cost: number;
  /** True while the balance is still being fetched — don't claim "insufficient" yet. */
  loading?: boolean;
  /** Opens the wallet so the user can top up without losing this checkout. */
  onAddCoins: () => void;
}

/**
 * The Coins panel on checkout: what you have, what this booking takes, and what
 * you're left with — plus a way out when it isn't enough.
 *
 * Selecting Coins used to render nothing at all: the balance was fetched but
 * never displayed, the cost was only ever shown in rupees, and being short was
 * only discoverable by tapping Pay and reading an error.
 */
function CoinsPanelBase({ balance, cost, loading, onAddCoins }: CoinsPanelProps) {
  const enough = hasEnoughCoins(balance, cost);
  const shortfall = coinShortfall(balance, cost);
  const remaining = balance - cost;

  if (loading) {
    return (
      <Animated.View entering={FadeIn.duration(200)} style={styles.card}>
        <View style={styles.loadingRow}>
          <ActivityIndicator size="small" color={COLORS.warning} />
          <Text style={styles.loadingText}>Checking your coin balance…</Text>
        </View>
      </Animated.View>
    );
  }

  return (
    <Animated.View
      entering={FadeIn.duration(200)}
      style={[styles.card, !enough && styles.cardShort]}
      accessibilityLabel={
        enough
          ? `You have ${formatCoins(balance)} ${COINS_LABEL}. This booking costs ${formatCoins(cost)} coins, leaving ${formatCoins(remaining)}.`
          : `You have ${formatCoins(balance)} ${COINS_LABEL}, but this booking costs ${formatCoins(cost)} coins. You are ${formatCoins(shortfall)} coins short.`
      }
    >
      {/* Balance hero */}
      <View style={styles.balanceRow}>
        <View style={styles.coinBadge}>
          <Coins size={rs.ms(16)} color={COLORS.warning} />
        </View>
        <View style={styles.balanceText}>
          <Text style={styles.balanceLabel}>Your balance</Text>
          <Text style={styles.balanceHint}>1 Coin = ₹1</Text>
        </View>
        <Text style={styles.balanceValue}>{formatCoins(balance)}</Text>
      </View>

      <View style={styles.divider} />

      {/* What this booking takes, and what's left */}
      <View style={styles.line}>
        <Text style={styles.lineLabel}>This booking</Text>
        <Text style={styles.lineSpend}>− {formatCoins(cost)}</Text>
      </View>

      <View style={styles.line}>
        <Text style={styles.lineLabel}>Balance after booking</Text>
        <Text style={[styles.lineValue, !enough && styles.lineValueShort]}>
          {enough ? formatCoins(remaining) : `Short by ${formatCoins(shortfall)}`}
        </Text>
      </View>

      {!enough && (
        <>
          <View style={styles.shortNotice}>
            <AlertTriangle size={rs.ms(13)} color={COLORS.warning} />
            <Text style={styles.shortText}>
              You need {formatCoins(shortfall)} more {shortfall === 1 ? 'coin' : 'coins'} to book with{' '}
              {COINS_LABEL}.
            </Text>
          </View>
          <Pressable
            onPress={onAddCoins}
            style={styles.addBtn}
            accessibilityRole="button"
            accessibilityLabel={`Add coins. You need ${formatCoins(shortfall)} more.`}
          >
            <Plus size={rs.ms(15)} color={COLORS.warning} strokeWidth={2.5} />
            <Text style={styles.addBtnText}>Add Coins</Text>
          </Pressable>
        </>
      )}
    </Animated.View>
  );
}

export const CoinsPanel = React.memo(CoinsPanelBase);

const styles = StyleSheet.create({
  card: {
    marginTop: SPACING.md,
    backgroundColor: COLORS.glassCard,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    borderColor: COLORS.stroke,
    padding: SPACING.lg,
  },
  cardShort: {
    borderColor: 'rgba(255,184,77,0.35)',
    backgroundColor: 'rgba(255,184,77,0.05)',
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  loadingText: {
    fontFamily: FONTS.medium,
    fontSize: rs.fs(13),
    color: COLORS.textSecondary,
  },
  balanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  coinBadge: {
    width: rs.ms(32),
    height: rs.ms(32),
    borderRadius: rs.ms(16),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,184,77,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,184,77,0.28)',
  },
  balanceText: {
    flex: 1,
  },
  balanceLabel: {
    fontFamily: FONTS.medium,
    fontSize: rs.fs(13),
    color: COLORS.textSecondary,
  },
  balanceHint: {
    fontFamily: FONTS.regular,
    fontSize: rs.fs(11),
    color: COLORS.mutedText,
    marginTop: rs.ms(1),
  },
  balanceValue: {
    fontFamily: FONTS.bold,
    fontSize: rs.fs(22),
    color: COLORS.warning,
    letterSpacing: 0.2,
  },
  divider: {
    height: rs.ms(1),
    backgroundColor: COLORS.stroke,
    marginVertical: SPACING.md,
  },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: rs.ms(5),
  },
  lineLabel: {
    fontFamily: FONTS.regular,
    fontSize: rs.fs(13),
    color: COLORS.textSecondary,
  },
  lineSpend: {
    fontFamily: FONTS.semiBold,
    fontSize: rs.fs(14),
    color: COLORS.textPrimary,
  },
  lineValue: {
    fontFamily: FONTS.semiBold,
    fontSize: rs.fs(14),
    color: COLORS.success,
  },
  lineValueShort: {
    color: COLORS.warning,
  },
  shortNotice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: rs.ms(6),
    marginTop: SPACING.md,
  },
  shortText: {
    flex: 1,
    fontFamily: FONTS.regular,
    fontSize: rs.fs(12),
    lineHeight: rs.fs(17),
    color: COLORS.textSecondary,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: rs.ms(7),
    height: rs.ms(44),
    marginTop: SPACING.md,
    borderRadius: RADIUS.button,
    backgroundColor: 'rgba(255,184,77,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,184,77,0.4)',
  },
  addBtnText: {
    fontFamily: FONTS.semiBold,
    fontSize: rs.fs(14),
    color: COLORS.warning,
  },
});
