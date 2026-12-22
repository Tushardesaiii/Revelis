// Sticky pay bar — the single, highly-prominent CTA that anchors the whole
// experience. Amount on the left (with an expandable bill affordance), an
// action-focused gradient button on the right, and a secure-payment line below.
// Fully controlled: amount/label/loading/disabled come from the parent.

import React from 'react';
import { View, Pressable, StyleSheet } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { LinearGradient } from 'expo-linear-gradient';
import { Lock, ShieldCheck } from 'lucide-react-native';
import { COLORS, TYPOGRAPHY, FONTS, SPACING } from '@/constants/theme';
import { SCREEN_PADDING } from '@/constants/layout';
import { GradientButton } from '@/components/ui';
import * as rs from '@/lib/responsive';

interface PayBarProps {
  amountLabel: string;
  caption?: string;
  ctaLabel: string;
  onPay: () => void;
  loading?: boolean;
  disabled?: boolean;
  bottomInset: number;
  /** Tapping the amount can reveal/scroll to the bill. Optional. */
  onPressAmount?: () => void;
}

export function PayBar({
  amountLabel,
  caption = 'incl. all taxes & fees',
  ctaLabel,
  onPay,
  loading,
  disabled,
  bottomInset,
  onPressAmount,
}: PayBarProps) {
  return (
    <View style={[styles.bar, { paddingBottom: bottomInset + SPACING.sm }]}>
      <LinearGradient colors={['transparent', COLORS.appBlack]} style={styles.fade} pointerEvents="none" />
      <View style={styles.content}>
        <Pressable
          onPress={onPressAmount}
          disabled={!onPressAmount}
          accessibilityRole={onPressAmount ? 'button' : 'text'}
          accessibilityLabel={`Total payable ${amountLabel}, ${caption}`}
          style={styles.amountBlock}
        >
          <View style={styles.amountRow}>
            <Text style={styles.amount}>{amountLabel}</Text>
          </View>
          <Text style={styles.caption}>{caption}</Text>
        </Pressable>

        <View style={styles.btnWrap}>
          {/* A disabled CTA drops the holo sweep entirely rather than just
              dimming: a shimmering button reads as alive and invites the tap
              it's about to refuse. Inert until the payment is actually ready. */}
          <GradientButton
            title={ctaLabel}
            onPress={onPay}
            size="lg"
            fullWidth
            loading={loading}
            disabled={disabled}
            icon={<Lock size={rs.ms(15)} color={COLORS.textPrimary} />}
            holo={!disabled}
            shimmer={!disabled}
          />
        </View>
      </View>

      <View style={styles.secureRow}>
        <ShieldCheck size={rs.ms(12)} color={COLORS.success} />
        <Text style={styles.secureText}>100% secure · encrypted payment</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: SPACING.md,
    backgroundColor: COLORS.appBlack,
  },
  fade: { position: 'absolute', top: rs.ms(-40), left: 0, right: 0, height: rs.ms(40) },
  content: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACING.md },
  amountBlock: { justifyContent: 'center' },
  amountRow: { flexDirection: 'row', alignItems: 'center', gap: rs.ms(4) },
  amount: { ...TYPOGRAPHY.title, fontSize: rs.fs(22), fontFamily: FONTS.semiBold, fontWeight: '700', color: COLORS.textPrimary },
  caption: { ...TYPOGRAPHY.label, fontFamily: FONTS.regular, color: COLORS.mutedText, marginTop: rs.ms(1) },
  btnWrap: { flex: 1, maxWidth: '60%' },
  secureRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: SPACING.xs, marginTop: SPACING.md },
  secureText: { ...TYPOGRAPHY.caption, color: COLORS.mutedText },
});

export default PayBar;
