import React, { useState, useRef, useEffect, useCallback } from 'react';
import { View, Pressable, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import { Text, TextInput } from '@/components/ui/AppText';
import { router, useLocalSearchParams } from 'expo-router';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSequence,
  withTiming,
  withRepeat,
  Easing,
} from 'react-native-reanimated';
import * as haptics from '@/lib/haptics';
import { SafeAreaWrapper } from '@/components/ui';
import { IconBack } from '@/components/icons';
import { useOtpAutofill } from '@/hooks/useOtpAutofill';
import { useAuthStore } from '@/stores/auth.store';
import { COLORS, TYPOGRAPHY, SPACING, EFFECTS, RADIUS } from '@/constants/theme';
import { SCREEN_PADDING } from '@/constants/layout';
import ENV from '@/config/env';
import * as rs from '@/lib/responsive';

const OTP_LENGTH = 6;
const RESEND_SECONDS = 30;

export default function OtpScreen() {
  const { phone } = useLocalSearchParams<{ phone: string }>();
  const { verifyOtp, login } = useAuthStore();
  // The whole code lives in ONE hidden input; the boxes are a visual reflection
  // of this string. This makes advance / backspace / paste / SMS-autofill all
  // work natively with zero per-box focus juggling.
  const [code, setCode] = useState('');
  const [focused, setFocused] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [resendTimer, setResendTimer] = useState(RESEND_SECONDS);
  const inputRef = useRef<TextInput | null>(null);
  const submitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const submittingRef = useRef(false);
  // Latest submit fn, so the stable autofill callback always calls the current one.
  const submitRef = useRef<(code: string) => void>(() => {});

  const shakeX = useSharedValue(0);
  // Blinking caret in the active (next-empty) box.
  const caretOpacity = useSharedValue(1);
  useEffect(() => {
    caretOpacity.value = withRepeat(
      withSequence(
        withTiming(0, { duration: 480, easing: Easing.ease }),
        withTiming(1, { duration: 480, easing: Easing.ease }),
      ),
      -1,
      false,
    );
  }, []);

  useEffect(() => () => {
    if (submitTimerRef.current) clearTimeout(submitTimerRef.current);
  }, []);

  const maskedPhone = phone
    ? `+91 ${phone.slice(0, 2)}${'X'.repeat(Math.max(0, phone.length - 4))}${phone.slice(-2)}`
    : '+91 XXXXXXXXXX';

  // Resend timer
  useEffect(() => {
    if (resendTimer <= 0) return;
    const interval = setInterval(() => {
      setResendTimer((t) => t - 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [resendTimer]);

  const handleChange = useCallback((text: string) => {
    setHasError(false);
    const digits = text.replace(/[^0-9]/g, '').slice(0, OTP_LENGTH);
    setCode((prev) => {
      if (digits.length > prev.length) haptics.tap();
      return digits;
    });
    // Auto-submit once the full code is in (covers typing, paste and SMS autofill).
    if (digits.length === OTP_LENGTH) {
      if (submitTimerRef.current) clearTimeout(submitTimerRef.current);
      submitTimerRef.current = setTimeout(() => submitOtp(digits), 80);
    }
  }, []);

  const focusInput = useCallback(() => inputRef.current?.focus(), []);

  // Background OTP autofill (progressive enhancement, silent on any failure).
  // A detected code fills the boxes and verifies through the existing flow.
  const handleAutofillCode = useCallback((detected: string) => {
    const digits = detected.replace(/[^0-9]/g, '').slice(0, OTP_LENGTH);
    if (digits.length !== OTP_LENGTH) return;
    setHasError(false);
    setCode(digits);
    if (submitTimerRef.current) clearTimeout(submitTimerRef.current);
    submitTimerRef.current = setTimeout(() => submitRef.current(digits), 60);
  }, []);

  const { autofillProps } = useOtpAutofill({
    length: OTP_LENGTH,
    onCodeDetected: handleAutofillCode,
    enabled: !verifying,
  });

  const submitOtp = async (code: string) => {
    // Mock bypass for development
    if (ENV.IS_MOCK && code === ENV.OTP_BYPASS) {
      haptics.success();
      router.replace('/(auth)/profile-details');
      return;
    }

    // Guard against a double-submit: a repeat verify with the same code hits an
    // already-consumed Twilio session and returns a spurious "unavailable" error.
    if (submittingRef.current) return;
    submittingRef.current = true;
    setVerifying(true);
    try {
      await verifyOtp(phone ?? '', code);
    } finally {
      submittingRef.current = false;
    }
    // Check store state after verify completes
    const { isAuthenticated, onboarded, error: verifyError } = useAuthStore.getState();
    if (isAuthenticated) {
      haptics.success();
      // Returning, already-onboarded users go straight home; new users onboard
      // starting with their profile details. Leave `verifying` on through the
      // navigation transition.
      router.replace(onboarded ? '/(tabs)/home' : '/(auth)/profile-details');
    } else {
      setVerifying(false);
      haptics.error();
      setHasError(true);
      // Clear and refocus so the user can retype immediately.
      setCode('');
      requestAnimationFrame(() => inputRef.current?.focus());
      shakeX.value = withSequence(
        withTiming(-12, { duration: 60 }),
        withTiming(12, { duration: 60 }),
        withTiming(-8, { duration: 60 }),
        withTiming(8, { duration: 60 }),
        withTiming(0, { duration: 60 }),
      );
    }
  };
  // Keep the autofill callback pointed at the latest submit closure.
  submitRef.current = submitOtp;

  const handleResend = async () => {
    if (resendTimer > 0) return;
    haptics.tap();
    setResendTimer(RESEND_SECONDS);
    setCode('');
    setHasError(false);
    inputRef.current?.focus();
    const result = await login(phone ?? '');
    if (!result.success) {
      Alert.alert('Could not resend', result.message || 'Please try again.');
    }
  };

  const shakeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shakeX.value }],
  }));
  const caretStyle = useAnimatedStyle(() => ({ opacity: caretOpacity.value }));

  return (
    <SafeAreaWrapper edges={['top', 'bottom']}>
      <View style={styles.container}>
        {/* Back */}
        <Pressable
          style={styles.backBtn}
          onPress={() => router.back()}
          hitSlop={{ top: rs.ms(10), bottom: rs.ms(10), left: rs.ms(10), right: rs.ms(10) }}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <IconBack size={rs.ms(24)} color={COLORS.textPrimary} />
        </Pressable>

        <Text style={styles.heading} accessibilityRole="header">Verify your number</Text>
        <Text style={styles.sub}>Enter the code sent to {maskedPhone}</Text>

        {/* OTP boxes — a visual reflection of the single hidden input below.
            Tapping anywhere on the row focuses that input. */}
        <Pressable onPress={focusInput} accessibilityLabel={`Enter the ${OTP_LENGTH}-digit verification code`}>
          <Animated.View style={[styles.otpRow, shakeStyle]}>
            {Array.from({ length: OTP_LENGTH }).map((_, i) => {
              const char = code[i] ?? '';
              const isActive = focused && i === code.length && !hasError;
              return (
                <View
                  key={i}
                  style={[
                    styles.otpBox,
                    char ? styles.otpBoxFilled : null,
                    isActive && styles.otpBoxFocused,
                    hasError && styles.otpBoxError,
                  ]}
                >
                  {char ? (
                    <Text style={styles.otpChar}>{char}</Text>
                  ) : isActive ? (
                    <Animated.View style={[styles.caret, caretStyle]} />
                  ) : null}
                </View>
              );
            })}
          </Animated.View>

          <TextInput
            ref={inputRef}
            style={styles.hiddenInput}
            value={code}
            onChangeText={handleChange}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            editable={!verifying}
            maxLength={OTP_LENGTH}
            caretHidden
            contextMenuHidden
            selectTextOnFocus={false}
            autoFocus
            {...autofillProps}
            accessibilityLabel={`Verification code, ${code.length} of ${OTP_LENGTH} digits entered`}
          />
        </Pressable>

        {/* Status: verifying takes precedence over the error message. */}
        {verifying ? (
          <View style={styles.statusRow} accessibilityLiveRegion="polite">
            <ActivityIndicator size="small" color={COLORS.neonPink} />
            <Text style={styles.verifyingText}>Verifying…</Text>
          </View>
        ) : hasError ? (
          <Text style={styles.errorText} accessibilityLiveRegion="polite">Invalid code. Try again.</Text>
        ) : null}

        {/* Resend */}
        <Pressable
          onPress={handleResend}
          style={styles.resendWrap}
          accessibilityRole="button"
          accessibilityLabel={resendTimer > 0 ? `Resend code in ${resendTimer} seconds` : 'Resend code'}
          accessibilityState={{ disabled: resendTimer > 0 }}
        >
          {resendTimer > 0 ? (
            <Text style={styles.resendTimer}>
              Resend code in {resendTimer}s
            </Text>
          ) : (
            <Text style={styles.resendActive}>Resend code</Text>
          )}
        </Pressable>
      </View>
    </SafeAreaWrapper>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: SCREEN_PADDING,
  },
  backBtn: {
    width: rs.ms(44),
    height: rs.ms(44),
    justifyContent: 'center',
    marginTop: SPACING.sm,
  },
  heading: {
    ...TYPOGRAPHY.sectionTitle,
    color: COLORS.textPrimary,
    marginTop: SPACING.xl,
  },
  sub: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
    marginTop: SPACING.sm,
  },
  otpRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: SPACING.sm,
    marginTop: SPACING.xxxl,
  },
  otpBox: {
    width: rs.ms(48),
    height: rs.ms(56),
    borderRadius: RADIUS.full,
    backgroundColor: EFFECTS.glassFill,
    borderWidth: 1,
    borderColor: COLORS.brightStroke,
    justifyContent: 'center',
    alignItems: 'center',
  },
  otpBoxFilled: {
    borderColor: COLORS.neonPink,
    backgroundColor: 'rgba(255,79,163,0.06)',
  },
  otpBoxFocused: {
    borderColor: COLORS.neonPink,
    borderWidth: 1.5,
  },
  otpBoxError: {
    borderColor: COLORS.danger,
  },
  otpChar: {
    ...TYPOGRAPHY.title,
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  caret: {
    width: rs.ms(2),
    height: rs.ms(24),
    borderRadius: rs.ms(1),
    backgroundColor: COLORS.neonPink,
  },
  // Transparent input layered over the boxes; it owns the real value + keyboard.
  hiddenInput: {
    ...StyleSheet.absoluteFillObject,
    color: 'transparent',
    backgroundColor: 'transparent',
    textAlign: 'center',
    fontSize: rs.fs(1),
  },
  errorText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.danger,
    textAlign: 'center',
    marginTop: SPACING.md,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    marginTop: SPACING.md,
  },
  verifyingText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
  },
  resendWrap: {
    alignItems: 'center',
    marginTop: SPACING.xxl,
    paddingVertical: SPACING.sm,
  },
  resendTimer: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.mutedText,
  },
  resendActive: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.neonPink,
    fontWeight: '600',
  },
});
