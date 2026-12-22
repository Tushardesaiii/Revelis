// The drawer every non-UPI method confirms in: net banking, wallets and coins.
//
// Why a sheet rather than a subform under the method list: an inline panel put
// the thing you had to fill in BELOW the pay button, so the button was reachable
// (and tappable) before the method was ever configured. People tapped Pay with
// nothing filled in and got a validation error for their trouble. A sheet puts
// the decision in front of the button instead of behind it — and it's how Card
// already worked, so all four methods now behave the same way.
//
// Presentation only: the screen owns the state and `onPay` is the screen's own
// pay path, exactly like CardDetailsSheet. Nothing here knows about Razorpay.

import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { Lock } from 'lucide-react-native';

import BottomSheet from '@/components/ui/BottomSheet';
import { GradientButton } from '@/components/ui';
import { COLORS, TYPOGRAPHY, SPACING } from '@/constants/theme';
import * as rs from '@/lib/responsive';

export interface PaymentMethodSheetProps {
  visible: boolean;
  onClose: () => void;
  /** Sheet header, e.g. "Net Banking". */
  title: string;
  /** The method's picker. */
  children: React.ReactNode;
  /** Formatted total, e.g. "₹1,240". Appended to the CTA. */
  amountLabel: string;
  ctaLabel: string;
  /** False while the method still lacks a valid selection. */
  canPay: boolean;
  /** Disables the CTA while a payment is in flight. */
  busy?: boolean;
  onPay: () => void;
  /** Replaces the default "goes straight to Razorpay" reassurance. */
  footnote?: string;
  snapPercent?: number;
}

export function PaymentMethodSheet({
  visible,
  onClose,
  title,
  children,
  amountLabel,
  ctaLabel,
  canPay,
  busy,
  onPay,
  footnote,
  snapPercent = 85,
}: PaymentMethodSheetProps) {
  return (
    <BottomSheet isVisible={visible} onClose={onClose} title={title} snapPoints={[snapPercent]}>
      <View style={styles.body}>
        {children}

        <View style={styles.secureRow}>
          <Lock size={rs.ms(12)} color={COLORS.mutedText} />
          <Text style={styles.secureText}>
            {footnote ?? 'Payment details go straight to Razorpay. Revelis never stores them.'}
          </Text>
        </View>

        <GradientButton
          title={busy ? ctaLabel : `${ctaLabel} · ${amountLabel}`}
          onPress={onPay}
          size="lg"
          holo
          shimmer
          disabled={!canPay || busy}
        />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: {
    gap: SPACING.lg,
  },
  secureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  secureText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.mutedText,
    flex: 1,
  },
});

export default PaymentMethodSheet;
