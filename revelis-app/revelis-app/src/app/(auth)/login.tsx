import React, { useState, useRef, useEffect } from 'react';
import { View, Pressable, StyleSheet, Dimensions, Platform, BackHandler, Image, Alert, ScrollView, Keyboard, InputAccessoryView } from 'react-native';
import { Text, TextInput } from '@/components/ui/AppText';

const PHONE_ACCESSORY_ID = 'phoneDoneBar';
import { router } from 'expo-router';
import Animated, {
  useSharedValue, useAnimatedStyle,
  withTiming, Easing,
} from 'react-native-reanimated';
import * as haptics from '@/lib/haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, ChevronDown } from 'lucide-react-native';
import { useAuthStore } from '@/stores/auth.store';
import { COLORS, SPACING, FONTS, EFFECTS } from '@/constants/theme';
import OnboardingButton from '@/components/ui/OnboardingButton';
import CountryPickerModal from '@/components/ui/CountryPickerModal';
import { DEFAULT_COUNTRY, flagFor, type Country } from '@/constants/countries';
import * as rs from '@/lib/responsive';

const { height: SCREEN_H } = Dimensions.get('window');
const OTP_LENGTH = 6;

/* ── Screen ──────────────────────────────────────────────────────────────── */

export default function LoginScreen() {
  const [phone, setPhone] = useState('');
  const [country, setCountry] = useState<Country>(DEFAULT_COUNTRY);
  const [showCountryPicker, setShowCountryPicker] = useState(false);
  const [showOtp, setShowOtp] = useState(false);
  // The whole OTP lives in ONE hidden input; the boxes are a visual reflection of
  // this string. Advance / backspace / paste / SMS-autofill then all work natively
  // with zero per-box focus juggling — the way production apps do it.
  const [code, setCode] = useState('');
  const [otpFocused, setOtpFocused] = useState(false);
  const [otpError, setOtpError] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const insets = useSafeAreaInsets();
  const { login, verifyOtp, isLoading } = useAuthStore();
  const otpInputRef = useRef<TextInput | null>(null);
  const sheetTranslate = useSharedValue(SCREEN_H);
  // How far to lift the sheet so its content clears the software keyboard. Driven
  // by real keyboard-frame events instead of relying on the OS to resize/pan the
  // window — the latter no longer moves content under Android edge-to-edge (SDK 54),
  // which is why the boxes hid behind the keyboard in the standalone build.
  const keyboardOffset = useSharedValue(0);

  // Track the keyboard frame and lift the whole sheet above it. iOS gets the
  // smoother `Will` events with a matching duration; Android emits `Did`.
  useEffect(() => {
    const showEvt = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvt = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const onShow = Keyboard.addListener(showEvt, (e) => {
      const duration = e.duration ?? 220;
      keyboardOffset.value = withTiming(e.endCoordinates.height, {
        duration,
        easing: Easing.out(Easing.cubic),
      });
    });
    const onHide = Keyboard.addListener(hideEvt, (e) => {
      const duration = e.duration ?? 180;
      keyboardOffset.value = withTiming(0, { duration, easing: Easing.in(Easing.cubic) });
    });
    return () => {
      onShow.remove();
      onHide.remove();
    };
  }, []);

  // Digits only; national numbers run 6–15 digits (E.164 caps the whole number
  // at 15, dial code included) so we accept anything in that band across countries.
  const phoneDigits = phone.replace(/\D/g, '');
  const isPhoneValid = phoneDigits.length >= 6 && phoneDigits.length <= 15;
  const fullPhone = `+${country.dial}${phoneDigits}`;

  const openSheet = () => {
    setShowOtp(true);
    // A clean slide-up that settles and stays — no spring overshoot / bounce.
    sheetTranslate.value = withTiming(0, { duration: 300, easing: Easing.out(Easing.cubic) });
    // Focus the hidden input a beat after the sheet settles so the keyboard rises with it.
    setTimeout(() => otpInputRef.current?.focus(), 320);
  };

  const closeSheet = () => {
    Keyboard.dismiss();
    sheetTranslate.value = withTiming(SCREEN_H, { duration: 280, easing: Easing.in(Easing.cubic) });
    setTimeout(() => { setShowOtp(false); setCode(''); setOtpError(''); }, 280);
  };

  // The sheet is a plain in-tree overlay (not a native Modal), so wire the Android
  // hardware back button ourselves to dismiss it — matching the old onRequestClose.
  useEffect(() => {
    if (!showOtp) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      closeSheet();
      return true;
    });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showOtp]);

  const handleSendOtp = async () => {
    if (!isPhoneValid) return;
    Keyboard.dismiss();
    const result = await login(fullPhone);
    if (!result.success) {
      Alert.alert('Could not send OTP', result.message || 'Please try again.');
      return;
    }
    openSheet();
  };

  const handleCodeChange = (text: string) => {
    setOtpError('');
    // Keep digits only, capped at the code length — covers typing, paste and SMS-autofill.
    const digits = text.replace(/\D/g, '').slice(0, OTP_LENGTH);
    setCode(digits);
    if (digits.length === OTP_LENGTH) {
      Keyboard.dismiss();
      handleVerify(digits);
    }
  };

  const handleVerify = async (codeArg?: string) => {
    const submitCode = codeArg ?? code;
    if (submitCode.length < OTP_LENGTH) return;
    // Guard against a double-submit: a second verify with the same code hits an
    // already-consumed Twilio session and returns a spurious "unavailable" error.
    if (isVerifying) return;
    setIsVerifying(true);
    haptics.tap();
    setOtpError('');
    try {
      await verifyOtp(fullPhone, submitCode);
      // verifyOtp swallows failures into the store; read the result back to decide.
      const { isAuthenticated, onboarded, error } = useAuthStore.getState();
      if (!isAuthenticated) {
        setOtpError(error || 'Incorrect or expired OTP. Please try again.');
        haptics.error();
        // Clear and refocus so the user can retype straight away.
        setCode('');
        requestAnimationFrame(() => otpInputRef.current?.focus());
        return;
      }
      closeSheet();
      // Returning, already-onboarded users go straight home; new users onboard.
      router.replace(onboarded ? '/(tabs)/home' : '/(auth)/profile-details');
    } finally {
      setIsVerifying(false);
    }
  };

  // Lift the bottom-anchored sheet by the full keyboard height so its bottom edge
  // sits exactly on top of the keyboard and every OTP box stays visible.
  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: sheetTranslate.value - keyboardOffset.value }],
  }));

  const otpFilled = code.length === OTP_LENGTH;

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <ArrowLeft size={rs.ms(20)} color={COLORS.textPrimary} strokeWidth={2} />
        </Pressable>
      </View>

      {/* Scrollable content — scrolls under the keypad; tap/drag outside to dismiss */}
      <ScrollView
        style={styles.content}
        contentContainerStyle={styles.contentInner}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
      >
        {/* Logo */}
        <View style={styles.logoWrap}>
          <Image source={require('../../../assets/app-logo.png')} style={styles.logo} resizeMode="contain" />
        </View>

        <Text style={styles.title}>Welcome back</Text>
        <Text style={styles.subtitle}>Sign in to discover events{'\n'}made for you</Text>

        {/* Phone input */}
        <View style={styles.phoneWrap}>
          <Pressable
            style={styles.countryCode}
            onPress={() => {
              Keyboard.dismiss();
              haptics.tap();
              setShowCountryPicker(true);
            }}
            hitSlop={8}
          >
            <Text style={styles.flag}>{flagFor(country.iso)}</Text>
            <Text style={styles.code}>+{country.dial}</Text>
            <ChevronDown size={rs.ms(14)} color={COLORS.mutedText} strokeWidth={1.5} />
          </Pressable>
          <View style={styles.phoneDivider} />
          <TextInput
            style={styles.phoneInput}
            value={phone}
            onChangeText={(t) => setPhone(t.replace(/\D/g, ''))}
            placeholder="Mobile number"
            placeholderTextColor={COLORS.mutedText}
            keyboardType="number-pad"
            maxLength={15}
            selectionColor={COLORS.neonPink}
            inputAccessoryViewID={Platform.OS === 'ios' ? PHONE_ACCESSORY_ID : undefined}
          />
        </View>
      </ScrollView>

      {/* Fixed bottom CTA */}
      <View style={[styles.bottomCta, { paddingBottom: insets.bottom + 24 }]}>
        <OnboardingButton
          label="Send OTP"
          onPress={handleSendOtp}
          loading={isLoading}
          disabled={!isPhoneValid}
        />
      </View>

      {/* Country picker */}
      <CountryPickerModal
        visible={showCountryPicker}
        selectedCountry={country}
        onSelect={setCountry}
        onClose={() => setShowCountryPicker(false)}
      />

      {/* OTP Bottom Sheet — a plain in-tree overlay (not a native Modal). A native
          Modal spawns its own Android window whose keyboard insets don't reach our
          Keyboard listeners under edge-to-edge, so the sheet couldn't be lifted and
          the keyboard covered the boxes in the standalone build. */}
      {showOtp && (
        <View style={[styles.overlay, { top: -insets.top }]}>
          <Pressable style={styles.backdrop} onPress={closeSheet} />
          <View style={styles.sheetContainer} pointerEvents="box-none">
            <Animated.View style={[styles.sheet, { paddingBottom: insets.bottom + 24 }, sheetStyle]}>
              <View style={styles.handle} />
              <Text style={styles.sheetTitle}>Enter OTP</Text>
              <Text style={styles.sheetSubtitle}>Sent to +{country.dial} {phone}</Text>

              {/* OTP boxes are a visual reflection of the single hidden input below.
                  Tapping anywhere on the row focuses that input. */}
              <Pressable onPress={() => otpInputRef.current?.focus()}>
                <View style={styles.otpRow}>
                  {Array.from({ length: OTP_LENGTH }).map((_, i) => {
                    const char = code[i] ?? '';
                    const isActive = otpFocused && i === code.length && !otpError;
                    return (
                      <View
                        key={i}
                        style={[
                          styles.otpBox,
                          char ? styles.otpBoxFilled : null,
                          isActive && styles.otpBoxActive,
                          !!otpError && styles.otpBoxError,
                        ]}
                      >
                        <Text style={styles.otpChar}>{char}</Text>
                      </View>
                    );
                  })}
                </View>

                <TextInput
                  ref={otpInputRef}
                  style={styles.otpHiddenInput}
                  value={code}
                  onChangeText={handleCodeChange}
                  onFocus={() => setOtpFocused(true)}
                  onBlur={() => setOtpFocused(false)}
                  keyboardType="number-pad"
                  maxLength={OTP_LENGTH}
                  caretHidden
                  contextMenuHidden
                  textContentType="oneTimeCode"
                  autoComplete="sms-otp"
                  editable={!isVerifying}
                />
              </Pressable>

              {otpError ? <Text style={styles.errorText}>{otpError}</Text> : null}

              <View style={styles.sheetCta}>
                <OnboardingButton label="Verify" onPress={() => handleVerify()} loading={isVerifying} disabled={!otpFilled} />
              </View>

              <Pressable style={styles.resendRow} onPress={async () => {
                haptics.tap();
                setCode('');
                setOtpError('');
                otpInputRef.current?.focus();
                const result = await login(fullPhone);
                Alert.alert(
                  result.success ? 'OTP Resent' : 'Could not resend',
                  result.success
                    ? 'A new code has been sent to your phone.'
                    : (result.message || 'Please try again.'),
                );
              }}>
                <Text style={styles.resendText}>
                  Didn't receive?{'  '}
                  <Text style={styles.resendLink}>Resend OTP</Text>
                </Text>
              </Pressable>
            </Animated.View>
          </View>
        </View>
      )}

      {/* Native iOS "Done" bar above the number pad for the phone field */}
      {Platform.OS === 'ios' && (
        <InputAccessoryView nativeID={PHONE_ACCESSORY_ID}>
          <View style={styles.accessoryBar}>
            <Pressable onPress={() => Keyboard.dismiss()} hitSlop={10}>
              <Text style={styles.accessoryDone}>Done</Text>
            </Pressable>
          </View>
        </InputAccessoryView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.appBlack },

  header: { paddingHorizontal: rs.ms(24), paddingVertical: SPACING.lg },
  backBtn: {
    width: rs.ms(40), height: rs.ms(40), borderRadius: rs.ms(12),
    backgroundColor: EFFECTS.glassFill,
    borderWidth: 1, borderColor: COLORS.stroke,
    justifyContent: 'center', alignItems: 'center',
  },

  content: { flex: 1 },
  contentInner: { paddingHorizontal: rs.ms(24), flexGrow: 1 },

  logoWrap: { alignItems: 'center', marginBottom: SPACING.xxl },
  logo: { width: rs.ms(80), height: rs.ms(80) },

  title: {
    fontFamily: FONTS.semiBold, fontSize: rs.fs(28),
    color: COLORS.textPrimary, lineHeight: rs.fs(36),
    textAlign: 'center',
  },
  subtitle: {
    fontFamily: FONTS.regular, fontSize: rs.fs(14),
    color: COLORS.textSecondary, marginTop: SPACING.sm,
    marginBottom: SPACING.xl, textAlign: 'center',
  },

  phoneWrap: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#0D0D0F',
    borderRadius: rs.ms(14), height: rs.ms(52),
    borderWidth: 1, borderColor: 'rgba(70,70,82,1)',
    paddingHorizontal: rs.ms(14), marginBottom: SPACING.xl,
  },
  countryCode: { flexDirection: 'row', alignItems: 'center', gap: rs.ms(6) },
  flag: { fontSize: rs.fs(16) },
  code: { fontFamily: FONTS.medium, fontSize: rs.fs(15), color: COLORS.textPrimary },
  phoneDivider: {
    width: rs.ms(1), height: rs.ms(22),
    backgroundColor: COLORS.stroke, marginHorizontal: rs.ms(12),
  },
  phoneInput: {
    flex: 1, fontFamily: FONTS.medium, fontSize: rs.fs(15), color: COLORS.textPrimary,
  },

  /* Fixed bottom */
  bottomCta: {
    paddingHorizontal: rs.ms(24), paddingTop: rs.ms(16),
    borderTopWidth: 1, borderTopColor: COLORS.stroke,
    backgroundColor: COLORS.appBlack,
  },
  accessoryBar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingHorizontal: rs.ms(16),
    paddingVertical: rs.ms(8),
    backgroundColor: '#1C1C1E',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#3A3A3C',
  },
  accessoryDone: {
    color: '#0A84FF',
    fontSize: rs.fs(17),
    fontFamily: FONTS.semiBold,
    paddingHorizontal: rs.ms(4),
  },

  /* Overlay + Backdrop — the sheet lives here, above the fixed bottom CTA.
     zIndex covers iOS; elevation is required for Android stacking order. */
  overlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 1000,
    elevation: 1000,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  sheetContainer: {
    position: 'absolute', left: 0, right: 0, bottom: 0,
  },
  sheet: {
    backgroundColor: '#0D0D0F',
    borderTopLeftRadius: rs.ms(28), borderTopRightRadius: rs.ms(28),
    borderWidth: 1, borderColor: COLORS.stroke,
    paddingHorizontal: rs.ms(24), paddingTop: rs.ms(16),
  },
  handle: {
    width: rs.ms(40), height: rs.ms(4), borderRadius: rs.ms(2),
    backgroundColor: COLORS.stroke,
    alignSelf: 'center', marginBottom: SPACING.xl,
  },
  sheetTitle: {
    fontFamily: FONTS.semiBold, fontSize: rs.fs(24),
    color: COLORS.textPrimary, marginBottom: rs.ms(6),
  },
  sheetSubtitle: {
    fontFamily: FONTS.regular, fontSize: rs.fs(14),
    color: COLORS.textSecondary, marginBottom: SPACING.xxl,
  },
  otpRow: {
    flexDirection: 'row', gap: rs.ms(10),
    justifyContent: 'space-between', marginBottom: SPACING.md,
  },
  otpBox: {
    flex: 1, height: rs.ms(56), borderRadius: rs.ms(12),
    backgroundColor: EFFECTS.glassFill,
    borderWidth: 1, borderColor: COLORS.stroke,
    justifyContent: 'center', alignItems: 'center',
  },
  otpBoxFilled: {
    borderColor: COLORS.neonPink,
    backgroundColor: 'rgba(255,79,163,0.06)',
  },
  otpBoxActive: {
    borderColor: COLORS.neonPink,
    borderWidth: 1.5,
  },
  otpBoxError: { borderColor: COLORS.danger },
  otpChar: {
    fontFamily: FONTS.semiBold, fontSize: rs.fs(22),
    color: COLORS.textPrimary,
  },
  // Transparent input layered over the boxes; it owns the real value + keyboard.
  otpHiddenInput: {
    ...StyleSheet.absoluteFillObject,
    color: 'transparent',
    backgroundColor: 'transparent',
    textAlign: 'center',
    fontSize: rs.fs(1),
  },
  errorText: {
    fontFamily: FONTS.regular, fontSize: rs.fs(13),
    color: COLORS.danger, marginBottom: SPACING.lg,
  },
  sheetCta: { marginTop: SPACING.lg, marginBottom: SPACING.md },
  resendRow: { alignItems: 'center', paddingVertical: SPACING.sm },
  resendText: {
    fontFamily: FONTS.regular, fontSize: rs.fs(14), color: COLORS.textSecondary,
  },
  resendLink: {
    fontFamily: FONTS.medium, color: COLORS.textPrimary,
    textDecorationLine: 'underline',
  },
});
