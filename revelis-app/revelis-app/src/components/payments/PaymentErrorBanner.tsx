// Inline, dismissible error surface for the payment sheet. Preferred over a
// blocking alert for recoverable issues (network, declined, expired session) so
// the user stays in context and can retry without losing their place.

import React from 'react';
import { View, Pressable, StyleSheet } from 'react-native';
import { Text } from '@/components/ui/AppText';
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated';
import { AlertTriangle, RotateCw, X } from 'lucide-react-native';
import { COLORS, TYPOGRAPHY, FONTS, SPACING, RADIUS } from '@/constants/theme';
import * as rs from '@/lib/responsive';

interface PaymentErrorBannerProps {
  message: string;
  onRetry?: () => void;
  onDismiss?: () => void;
}

export function PaymentErrorBanner({ message, onRetry, onDismiss }: PaymentErrorBannerProps) {
  return (
    <Animated.View
      entering={FadeInDown.duration(260)}
      exiting={FadeOut.duration(150)}
      style={styles.banner}
      accessibilityRole="alert"
      accessibilityLabel={`Payment error: ${message}`}
    >
      <View style={styles.iconWrap}>
        <AlertTriangle size={rs.ms(16)} color={COLORS.danger} />
      </View>
      <Text style={styles.message} numberOfLines={2}>{message}</Text>
      {onRetry ? (
        <Pressable onPress={onRetry} hitSlop={10} accessibilityRole="button" accessibilityLabel="Retry payment" style={styles.retryBtn}>
          <RotateCw size={rs.ms(14)} color={COLORS.danger} />
          <Text style={styles.retryText}>Retry</Text>
        </Pressable>
      ) : null}
      {onDismiss ? (
        <Pressable onPress={onDismiss} hitSlop={10} accessibilityRole="button" accessibilityLabel="Dismiss error" style={styles.dismissBtn}>
          <X size={rs.ms(16)} color={COLORS.textSecondary} />
        </Pressable>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: 'rgba(255,59,95,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,59,95,0.32)',
    borderRadius: RADIUS.card - 8,
    padding: SPACING.md,
  },
  iconWrap: { width: rs.ms(28), height: rs.ms(28), borderRadius: rs.ms(14), backgroundColor: 'rgba(255,59,95,0.14)', alignItems: 'center', justifyContent: 'center' },
  message: { flex: 1, ...TYPOGRAPHY.caption, color: COLORS.textPrimary },
  retryBtn: { flexDirection: 'row', alignItems: 'center', gap: rs.ms(4), paddingHorizontal: SPACING.xs },
  retryText: { ...TYPOGRAPHY.caption, fontFamily: FONTS.semiBold, fontWeight: '700', color: COLORS.danger },
  dismissBtn: { width: rs.ms(26), height: rs.ms(26), alignItems: 'center', justifyContent: 'center' },
});

export default PaymentErrorBanner;
