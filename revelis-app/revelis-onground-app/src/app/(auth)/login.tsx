import React, { useRef, useState } from 'react';
import {
  Alert,
  Dimensions,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';

import { GradientButton, Icon, Txt } from '@/components/kit';
import { useSession } from '@/store/session-store';
import { COLORS, FONTS, RADIUS, SPACING } from '@/theme';

const { height: SCREEN_H } = Dimensions.get('window');
const OTP_LENGTH = 6;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const { authenticate, otpBypass } = useSession();

  // Phone + OTP
  const [phone, setPhone] = useState('');
  const [showOtp, setShowOtp] = useState(false);
  const [otp, setOtp] = useState<string[]>(Array(OTP_LENGTH).fill(''));
  const [otpError, setOtpError] = useState('');
  const inputRefs = useRef<Array<TextInput | null>>([]);
  const sheetTranslate = useSharedValue(SCREEN_H);

  // Email + password
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailError, setEmailError] = useState('');

  const isPhoneValid = phone.replace(/\s/g, '').length >= 10;
  const otpFilled = otp.every((d) => d !== '');
  const isEmailValid = EMAIL_RE.test(email.trim());
  const canEmailSubmit = isEmailValid && password.length >= 6;

  /* ── Phone / OTP ───────────────────────────────────────────────────────── */

  const openSheet = () => {
    setShowOtp(true);
    // Timing curve (no spring overshoot) so the sheet glides up without bouncing.
    sheetTranslate.value = withTiming(0, { duration: 300, easing: Easing.out(Easing.cubic) });
  };

  const closeSheet = () => {
    // Drop the keyboard first so a still-focused OTP box can't leave it hanging
    // over the next screen (same fix as the consumer app's onboarding gate).
    Keyboard.dismiss();
    sheetTranslate.value = withTiming(SCREEN_H, { duration: 280, easing: Easing.in(Easing.cubic) });
    setTimeout(() => {
      setShowOtp(false);
      setOtp(Array(OTP_LENGTH).fill(''));
      setOtpError('');
    }, 280);
  };

  const handleSendOtp = () => {
    if (!isPhoneValid) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    openSheet();
  };

  const handleOtpChange = (val: string, idx: number) => {
    const next = [...otp];
    next[idx] = val.replace(/\D/g, '').slice(-1);
    setOtp(next);
    setOtpError('');
    if (val && idx < OTP_LENGTH - 1) inputRefs.current[idx + 1]?.focus();
  };

  const handleOtpKeyPress = (key: string, idx: number) => {
    if (key === 'Backspace' && !otp[idx] && idx > 0) {
      inputRefs.current[idx - 1]?.focus();
    }
  };

  const handleVerify = () => {
    const code = otp.join('');
    if (code.length < OTP_LENGTH) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    if (code !== otpBypass) {
      setOtpError(`Incorrect OTP. Use ${otpBypass} for demo.`);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      return;
    }
    closeSheet();
    authenticate('phone', `+91${phone.replace(/\s/g, '')}`);
    router.replace('/(auth)/complete');
  };

  /* ── Email / password ──────────────────────────────────────────────────── */

  const handleEmailSignIn = () => {
    if (!canEmailSubmit) {
      setEmailError(!isEmailValid ? 'Enter a valid email' : 'Password must be at least 6 characters');
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    setEmailError('');
    Keyboard.dismiss();
    authenticate('email', email.trim().toLowerCase());
    router.replace('/(auth)/complete');
  };

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: sheetTranslate.value }],
  }));

  // One shared CTA: an entered email means they're signing in with a password,
  // otherwise we fall back to the mobile-number OTP flow.
  const usingEmail = email.trim().length > 0;
  const ctaTitle = usingEmail ? 'Sign in' : 'Send OTP';
  const ctaDisabled = usingEmail ? !canEmailSubmit : !isPhoneValid;
  const onCtaPress = usingEmail ? handleEmailSignIn : handleSendOtp;

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={[styles.root, { paddingTop: insets.top }]}>
        {/* Header */}
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
            <Icon name="arrowLeft" size={20} color={COLORS.textPrimary} />
          </Pressable>
        </View>

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          bounces={false}
        >
          <View style={styles.logoWrap}>
            <Image
              source={require('../../../assets/images/app-logo.png')}
              style={styles.logo}
              resizeMode="contain"
            />
          </View>

          <Txt variant="sectionTitle" center>
            Staff sign in
          </Txt>
          <Txt variant="bodySmall" color={COLORS.textSecondary} center style={styles.subtitle}>
            Sign in to start working the gates
          </Txt>

          {/* Email + password */}
          <View style={styles.fieldWrap}>
            <TextInput
              style={styles.fieldInput}
              value={email}
              onChangeText={(t) => {
                setEmail(t);
                setEmailError('');
              }}
              placeholder="Work email"
              placeholderTextColor={COLORS.mutedText}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              selectionColor={COLORS.neonPink}
            />
          </View>
          <View style={styles.fieldWrap}>
            <TextInput
              style={styles.fieldInput}
              value={password}
              onChangeText={(t) => {
                setPassword(t);
                setEmailError('');
              }}
              placeholder="Password"
              placeholderTextColor={COLORS.mutedText}
              secureTextEntry
              autoCapitalize="none"
              selectionColor={COLORS.neonPink}
            />
          </View>
          {emailError ? (
            <Txt variant="caption" color={COLORS.danger} style={styles.fieldError}>
              {emailError}
            </Txt>
          ) : null}

          {/* Divider */}
          <View style={styles.divider}>
            <View style={styles.dividerLine} />
            <Txt variant="caption" color={COLORS.mutedText}>
              or use your mobile number
            </Txt>
            <View style={styles.dividerLine} />
          </View>

          {/* Phone input */}
          <View style={[styles.phoneWrap, usingEmail && styles.phoneWrapDisabled]}>
            <View style={styles.countryCode}>
              <Txt variant="bodySemi">🇮🇳</Txt>
              <Txt variant="bodySemi">+91</Txt>
            </View>
            <View style={styles.phoneDivider} />
            <TextInput
              style={styles.phoneInput}
              value={phone}
              onChangeText={(t) => setPhone(t.replace(/[^\d\s]/g, ''))}
              placeholder="Mobile number"
              placeholderTextColor={COLORS.mutedText}
              keyboardType="number-pad"
              maxLength={12}
              selectionColor={COLORS.neonPink}
              editable={!usingEmail}
            />
          </View>

          {/* Shared CTA — Sign in with email, else Send OTP for mobile */}
          <GradientButton title={ctaTitle} onPress={onCtaPress} disabled={ctaDisabled} holo />
        </ScrollView>
      </View>

      {/* OTP sheet (phone) */}
      {showOtp && (
        <Modal transparent animationType="none" onRequestClose={closeSheet}>
          <Pressable style={styles.backdrop} onPress={closeSheet} />
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'position' : undefined}
            style={styles.sheetContainer}
          >
            <Animated.View style={[styles.sheet, { paddingBottom: insets.bottom + 24 }, sheetStyle]}>
              <View style={styles.handle} />
              <Txt variant="title">Enter OTP</Txt>
              <Txt variant="bodySmall" color={COLORS.textSecondary} style={styles.sheetSub}>
                Sent to +91 {phone} · use {otpBypass} for demo
              </Txt>

              <View style={styles.otpRow}>
                {otp.map((digit, i) => (
                  <TextInput
                    key={i}
                    ref={(r) => {
                      inputRefs.current[i] = r;
                    }}
                    style={[
                      styles.otpBox,
                      !!digit && styles.otpBoxFilled,
                      !!otpError && styles.otpBoxError,
                    ]}
                    value={digit}
                    onChangeText={(v) => handleOtpChange(v, i)}
                    onKeyPress={({ nativeEvent }) => handleOtpKeyPress(nativeEvent.key, i)}
                    keyboardType="number-pad"
                    maxLength={1}
                    selectionColor={COLORS.neonPink}
                    autoFocus={i === 0}
                  />
                ))}
              </View>

              {otpError ? (
                <Txt variant="caption" color={COLORS.danger} style={styles.errorText}>
                  {otpError}
                </Txt>
              ) : null}

              <View style={styles.sheetCta}>
                <GradientButton title="Verify" onPress={handleVerify} disabled={!otpFilled} holo />
              </View>

              <Pressable
                style={styles.resendRow}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                  Alert.alert('OTP Resent', `Use ${otpBypass} for demo.`);
                }}
              >
                <Txt variant="bodySmall" color={COLORS.textSecondary}>
                  Didn't receive?{'  '}
                  <Txt variant="bodySmall" color={COLORS.textPrimary} style={styles.resendLink}>
                    Resend OTP
                  </Txt>
                </Txt>
              </Pressable>
            </Animated.View>
          </KeyboardAvoidingView>
        </Modal>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.appBlack },

  header: { paddingHorizontal: SPACING.xl, paddingVertical: SPACING.lg },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.glassCard,
    borderWidth: 1,
    borderColor: COLORS.stroke,
    justifyContent: 'center',
    alignItems: 'center',
  },

  content: { paddingHorizontal: SPACING.xl, paddingBottom: SPACING.xxl },
  logoWrap: { alignItems: 'center', marginBottom: SPACING.xxl },
  logo: { width: 80, height: 80 },
  subtitle: { marginTop: SPACING.sm, marginBottom: SPACING.xl },

  phoneWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.glassCard,
    borderRadius: 14,
    height: 52,
    borderWidth: 1,
    borderColor: COLORS.brightStroke,
    paddingHorizontal: 14,
    marginBottom: SPACING.lg,
  },
  phoneWrapDisabled: { opacity: 0.45 },
  countryCode: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  phoneDivider: { width: 1, height: 22, backgroundColor: COLORS.stroke, marginHorizontal: 12 },
  phoneInput: { flex: 1, fontFamily: FONTS.medium, fontSize: 15, color: COLORS.textPrimary },

  divider: { flexDirection: 'row', alignItems: 'center', marginVertical: SPACING.xl, gap: SPACING.md },
  dividerLine: { flex: 1, height: 1, backgroundColor: COLORS.stroke },

  fieldWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.glassCard,
    borderRadius: 14,
    height: 52,
    borderWidth: 1,
    borderColor: COLORS.brightStroke,
    paddingHorizontal: 14,
    marginBottom: 12,
  },
  fieldInput: { flex: 1, fontFamily: FONTS.medium, fontSize: 15, color: COLORS.textPrimary },
  fieldError: { marginBottom: 12 },

  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.6)' },
  sheetContainer: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  sheet: {
    backgroundColor: COLORS.deepSurface,
    borderTopLeftRadius: RADIUS.sheet,
    borderTopRightRadius: RADIUS.sheet,
    borderWidth: 1,
    borderColor: COLORS.stroke,
    paddingHorizontal: SPACING.xl,
    paddingTop: 16,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.brightStroke,
    alignSelf: 'center',
    marginBottom: SPACING.xl,
  },
  sheetSub: { marginTop: 6, marginBottom: SPACING.xxl },
  otpRow: { flexDirection: 'row', gap: 10, justifyContent: 'space-between', marginBottom: SPACING.md },
  otpBox: {
    flex: 1,
    height: 56,
    borderRadius: 12,
    backgroundColor: COLORS.glassCard,
    borderWidth: 1,
    borderColor: COLORS.stroke,
    textAlign: 'center',
    fontFamily: FONTS.semiBold,
    fontSize: 22,
    color: COLORS.textPrimary,
  },
  otpBoxFilled: { borderColor: COLORS.brightStroke },
  otpBoxError: { borderColor: COLORS.danger },
  errorText: { marginBottom: SPACING.lg },
  sheetCta: { marginTop: SPACING.lg, marginBottom: SPACING.md },
  resendRow: { alignItems: 'center', paddingVertical: SPACING.sm },
  resendLink: { textDecorationLine: 'underline' },
});
