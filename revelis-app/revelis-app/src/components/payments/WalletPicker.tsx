// Wallet selector. The codes come from the gateway (see usePaymentMethods), not
// from a bundled list — the hardcoded one carried `phonepe`, `freecharge` and
// `jiomoney`, none of which this Razorpay account accepts, so picking one was a
// guaranteed failure at submit.
//
// Razorpay's /methods returns wallets as codes only (`{mobikwik: true}`), with
// no display names, so the label map below is presentation. An unknown code
// still renders — prettified — rather than being hidden, because the gateway
// accepting it is what matters.
//
// Presentational: the selected code is owned by the parent screen.

import React from 'react';
import { View, Pressable, StyleSheet, ActivityIndicator } from 'react-native';
import { Text } from '@/components/ui/AppText';
import * as haptics from '@/lib/haptics';
import { Check, Wallet } from 'lucide-react-native';

import { COLORS, TYPOGRAPHY, SPACING, RADIUS } from '@/constants/theme';
import { walletLabel } from '@/lib/payments/methods.catalog';
import * as rs from '@/lib/responsive';

interface WalletPickerProps {
  /** Razorpay wallet codes the account accepts, e.g. ["mobikwik", "payzapp"]. */
  wallets: string[];
  loading?: boolean;
  selected: string;
  onSelect: (code: string) => void;
}

export function WalletPicker({ wallets, loading, selected, onSelect }: WalletPickerProps) {
  if (loading) {
    return (
      <View>
        <Text style={styles.formTitle}>Select Wallet</Text>
        <View style={styles.stateBox}>
          <ActivityIndicator color={COLORS.textSecondary} />
          <Text style={styles.stateText}>Loading wallets…</Text>
        </View>
      </View>
    );
  }

  if (wallets.length === 0) {
    return (
      <View>
        <Text style={styles.formTitle}>Select Wallet</Text>
        <View style={styles.stateBox}>
          <Wallet size={rs.ms(22)} color={COLORS.mutedText} />
          <Text style={styles.stateText}>
            No wallets are available right now. Pay by card or UPI instead.
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View>
      <Text style={styles.formTitle}>Select Wallet</Text>
      <View style={styles.walletRow}>
        {wallets.map((code) => {
          const isSelected = selected === code;
          const label = walletLabel(code);
          return (
            <Pressable
              key={code}
              style={[styles.walletPill, isSelected && styles.walletPillSelected]}
              onPress={() => {
                haptics.tap();
                onSelect(code);
              }}
              accessibilityRole="radio"
              accessibilityState={{ selected: isSelected }}
              accessibilityLabel={label}
            >
              {isSelected && <Check size={rs.ms(13)} color={COLORS.neonPink} strokeWidth={3} />}
              <Text style={[styles.walletPillText, isSelected && styles.walletPillTextSelected]}>
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  formTitle: {
    ...TYPOGRAPHY.bodySmall,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: SPACING.md,
  },
  stateBox: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    paddingVertical: SPACING.xl,
    paddingHorizontal: SPACING.md,
  },
  stateText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.mutedText,
    textAlign: 'center',
  },
  walletRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  walletPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs.ms(5),
    paddingHorizontal: SPACING.md,
    paddingVertical: rs.ms(9),
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.glassCard,
    borderWidth: 1,
    borderColor: COLORS.stroke,
  },
  walletPillSelected: {
    borderColor: COLORS.neonPink,
    backgroundColor: 'rgba(255,0,128,0.1)',
  },
  walletPillText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  walletPillTextSelected: {
    color: COLORS.textPrimary,
  },
});

export default WalletPicker;
