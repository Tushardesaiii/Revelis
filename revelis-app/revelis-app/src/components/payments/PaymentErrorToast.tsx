// Auto-dismissing error toast for the payment sheet. Unlike an inline banner it
// floats over the content (no layout shift / no "new section") and retracts on
// its own after a few seconds — used ONLY for payment errors. Tap to dismiss.

import React, { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import Animated, { FadeInDown, FadeOutUp } from 'react-native-reanimated';
import { AlertTriangle } from 'lucide-react-native';
import { COLORS, TYPOGRAPHY, SPACING, RADIUS } from '@/constants/theme';
import * as rs from '@/lib/responsive';

interface PaymentErrorToastProps {
  message: string;
  /** Distance from the top of the screen (usually safe-area top + header). */
  topOffset: number;
  /** Auto-hide delay in ms. */
  duration?: number;
  onHide: () => void;
}

export function PaymentErrorToast({ message, topOffset, duration = 4000, onHide }: PaymentErrorToastProps) {
  // (Re)start the auto-hide timer whenever the message changes, so a second
  // failure re-arms the countdown instead of vanishing on the first one's timer.
  useEffect(() => {
    const timer = setTimeout(onHide, duration);
    return () => clearTimeout(timer);
  }, [message, duration, onHide]);

  return (
    <Animated.View
      entering={FadeInDown.duration(240)}
      exiting={FadeOutUp.duration(200)}
      style={[styles.wrap, { top: topOffset }]}
      pointerEvents="box-none"
    >
      <Pressable
        onPress={onHide}
        style={styles.toast}
        accessibilityRole="alert"
        accessibilityLabel={`Payment error: ${message}. Tap to dismiss.`}
      >
        <View style={styles.iconWrap}>
          <AlertTriangle size={rs.ms(16)} color={COLORS.danger} />
        </View>
        <Text style={styles.message} numberOfLines={3}>{message}</Text>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // Full-width anchor; box-none lets touches through everywhere except the pill.
  wrap: {
    position: 'absolute',
    left: SPACING.lg,
    right: SPACING.lg,
    zIndex: 1000,
    elevation: 1000,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: '#1A0E12',
    borderWidth: 1,
    borderColor: 'rgba(255,59,95,0.42)',
    borderRadius: RADIUS.card - 8,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.md,
    // Soft, non-glowing elevation so it reads as a floating surface.
    shadowColor: '#000',
    shadowOffset: { width: 0, height: rs.ms(6) },
    shadowOpacity: 0.4,
    shadowRadius: rs.ms(16),
  },
  iconWrap: {
    width: rs.ms(28),
    height: rs.ms(28),
    borderRadius: rs.ms(14),
    backgroundColor: 'rgba(255,59,95,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  message: { flex: 1, ...TYPOGRAPHY.caption, color: COLORS.textPrimary },
});

export default PaymentErrorToast;
