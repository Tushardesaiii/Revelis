import React, { useMemo, useState, useEffect } from 'react';
import { View, Pressable, StyleSheet, ScrollView, KeyboardAvoidingView, Platform, Keyboard, Modal } from 'react-native';
import { Text, TextInput } from '@/components/ui/AppText';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import * as haptics from '@/lib/haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, User as UserIcon, Mail, Mars, Venus, Transgender, CircleDashed, Calendar } from 'lucide-react-native';
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useAuthStore, type Gender } from '@/stores/auth.store';
import { COLORS, SPACING, FONTS, EFFECTS } from '@/constants/theme';
import OnboardingButton from '@/components/ui/OnboardingButton';
import * as rs from '@/lib/responsive';

const GENDERS: { id: Gender; label: string; Icon: React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }> }[] = [
  { id: 'male', label: 'Male', Icon: Mars },
  { id: 'female', label: 'Female', Icon: Venus },
  { id: 'non-binary', label: 'Non-binary', Icon: Transgender },
  { id: 'undisclosed', label: 'Prefer not to say', Icon: CircleDashed },
];

const MIN_AGE = 18;

/* Whole-years age on a given reference day. */
function yearsBetween(dob: Date, ref: Date): number {
  let age = ref.getFullYear() - dob.getFullYear();
  const beforeBirthday =
    ref.getMonth() < dob.getMonth() ||
    (ref.getMonth() === dob.getMonth() && ref.getDate() < dob.getDate());
  if (beforeBirthday) age -= 1;
  return age;
}

const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

function formatDob(d: Date): string {
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

function toIso(d: Date): string {
  return `${d.getFullYear().toString().padStart(4, '0')}-${(d.getMonth() + 1)
    .toString()
    .padStart(2, '0')}-${d.getDate().toString().padStart(2, '0')}`;
}

// Capitalise the first letter of every word (the char at the start and any char
// following whitespace). Runs on each keystroke so it also fixes pastes and
// mid-string edits, not just fresh typing. Uppercasing non-letters is a no-op.
function capitalizeWords(s: string): string {
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const prev = s[i - 1];
    const atWordStart = i === 0 || prev === ' ' || prev === '\n' || prev === '\t';
    out += atWordStart ? s[i].toUpperCase() : s[i];
  }
  return out;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ProfileDetailsScreen() {
  const insets = useSafeAreaInsets();
  const { profile, setProfileDetails } = useAuthStore();

  // Hide the bottom CTA while the keypad is up so it never floats over the
  // fields; the keyboard's Done key dismisses input instead.
  const [kbVisible, setKbVisible] = useState(false);
  useEffect(() => {
    const showEvt = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvt = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvt, () => setKbVisible(true));
    const hideSub = Keyboard.addListener(hideEvt, () => setKbVisible(false));
    return () => { showSub.remove(); hideSub.remove(); };
  }, []);

  const [fullName, setFullName] = useState(profile.fullName);
  const [email, setEmail] = useState(profile.email);
  const [emailTouched, setEmailTouched] = useState(false);
  const [gender, setGender] = useState<Gender | null>(profile.gender);
  const [dob, setDob] = useState<Date | null>(null);
  const [showPicker, setShowPicker] = useState(false);

  // Latest birth date that still satisfies the 18+ requirement — also the
  // picker's max selectable day and a sensible default landing point.
  const maxDob = useMemo(() => {
    const t = new Date();
    return new Date(t.getFullYear() - MIN_AGE, t.getMonth(), t.getDate());
  }, []);
  const minDob = useMemo(() => new Date(1900, 0, 1), []);

  const error = useMemo(() => {
    if (!dob) return null;
    if (yearsBetween(dob, new Date()) < MIN_AGE) return `You must be at least ${MIN_AGE} to join`;
    return null;
  }, [dob]);

  const iso = dob && !error ? toIso(dob) : null;

  const nameValid = fullName.trim().length >= 2;
  const emailTrimmed = email.trim();
  const emailValid = EMAIL_RE.test(emailTrimmed);
  // Once the user has interacted with the email field, surface a message: empty
  // means it's required, non-empty-but-bad means the format is wrong.
  const emailErrorMsg =
    emailTouched && !emailValid
      ? emailTrimmed.length === 0
        ? 'Email is required'
        : 'Enter a valid email address'
      : null;
  const canContinue = nameValid && emailValid && !!gender && !!iso;

  const selectGender = (g: Gender) => {
    haptics.tap();
    setGender(g);
  };

  const openPicker = () => {
    Keyboard.dismiss();
    haptics.tap();
    setShowPicker(true);
  };

  const onPickerChange = (event: DateTimePickerEvent, selected?: Date) => {
    // Android fires once and dismisses itself; iOS updates live in the modal.
    if (Platform.OS === 'android') {
      setShowPicker(false);
      if (event.type === 'set' && selected) setDob(selected);
      return;
    }
    if (selected) setDob(selected);
  };

  const handleContinue = () => {
    if (!canContinue || !iso || !gender) return;
    setProfileDetails({ fullName: fullName.trim(), email: email.trim(), gender, dob: iso });
    router.push('/(auth)/interest-dna');
  };

  const handleBack = () => {
    haptics.tap();
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(auth)/welcome');
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={[styles.root, { paddingTop: insets.top }]}>
        {/* Header */}
        <View style={styles.header}>
          <Pressable onPress={handleBack} style={styles.backBtn}>
            <ArrowLeft size={rs.ms(20)} color={COLORS.textPrimary} strokeWidth={2} />
          </Pressable>
        </View>

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 140 }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          bounces={false}
        >
          {/* Title */}
          <View style={styles.titleBlock}>
            <Text style={styles.title}>Tell us about you</Text>
            <Text style={styles.subtitle}>
              The basics that make your profile real and your matches relevant.
            </Text>
          </View>

          {/* Full name */}
          <Text style={styles.fieldLabel}>FULL NAME</Text>
          <View style={styles.inputWrap}>
            <UserIcon size={rs.ms(18)} color={COLORS.mutedText} strokeWidth={1.5} />
            <TextInput
              style={styles.input}
              value={fullName}
              onChangeText={(t) => setFullName(capitalizeWords(t))}
              placeholder="Your full name"
              placeholderTextColor={COLORS.mutedText}
              autoCapitalize="words"
              selectionColor={COLORS.neonPink}
              returnKeyType="next"
              onSubmitEditing={() => Keyboard.dismiss()}
            />
          </View>

          {/* Email */}
          <Text style={[styles.fieldLabel, styles.fieldLabelSpaced]}>EMAIL</Text>
          <View style={[styles.inputWrap, emailErrorMsg && styles.inputWrapError]}>
            <Mail size={rs.ms(18)} color={emailErrorMsg ? COLORS.danger : COLORS.mutedText} strokeWidth={1.5} />
            <TextInput
              style={styles.input}
              value={email}
              onChangeText={(t) => setEmail(t.replace(/\s/g, ''))}
              onBlur={() => setEmailTouched(true)}
              placeholder="you@email.com"
              placeholderTextColor={COLORS.mutedText}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              keyboardType="email-address"
              selectionColor={COLORS.neonPink}
              returnKeyType="done"
              onSubmitEditing={() => Keyboard.dismiss()}
            />
          </View>
          {emailErrorMsg && <Text style={styles.errorText}>{emailErrorMsg}</Text>}

          {/* Gender */}
          <Text style={[styles.fieldLabel, styles.fieldLabelSpaced]}>GENDER</Text>
          <View style={styles.genderGrid}>
            {GENDERS.map((g) => {
              const active = gender === g.id;
              return (
                <Pressable
                  key={g.id}
                  onPress={() => selectGender(g.id)}
                  style={styles.genderCell}
                >
                  {active ? (
                    <View style={[styles.genderChip, styles.genderChipActive]}>
                      <LinearGradient
                        colors={['rgba(255, 79, 163, 0)', '#FF4FA3', 'rgba(255, 79, 163, 0)']}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={styles.topBorderLine}
                      />
                      <g.Icon size={rs.ms(18)} color="#FFFFFF" strokeWidth={1.6} />
                      <Text style={[styles.genderLabel, styles.genderLabelActive]}>{g.label}</Text>
                    </View>
                  ) : (
                    <View style={[styles.genderChip, styles.genderChipDefault]}>
                      <g.Icon size={rs.ms(18)} color={COLORS.textSecondary} strokeWidth={1.6} />
                      <Text style={styles.genderLabel}>{g.label}</Text>
                    </View>
                  )}
                </Pressable>
              );
            })}
          </View>

          {/* DOB */}
          <Text style={[styles.fieldLabel, styles.fieldLabelSpaced]}>DATE OF BIRTH</Text>
          <Pressable style={styles.inputWrap} onPress={openPicker}>
            <Calendar size={rs.ms(18)} color={COLORS.mutedText} strokeWidth={1.5} />
            <Text style={[styles.dobValue, !dob && styles.dobPlaceholder]}>
              {dob ? formatDob(dob) : 'Select your date of birth'}
            </Text>
          </Pressable>
          {error ? (
            <Text style={styles.errorText}>{error}</Text>
          ) : (
            <Text style={styles.dobHint}>You must be {MIN_AGE}+ to use Revelis</Text>
          )}
        </ScrollView>

        {/* Date of birth picker */}
        {Platform.OS === 'ios' ? (
          <Modal visible={showPicker} transparent animationType="slide" onRequestClose={() => setShowPicker(false)}>
            <Pressable style={styles.pickerBackdrop} onPress={() => setShowPicker(false)}>
              <Pressable style={[styles.pickerSheet, { paddingBottom: insets.bottom + 8 }]}>
                <View style={styles.pickerHeader}>
                  <Text style={styles.pickerTitle}>Date of birth</Text>
                  <Pressable onPress={() => setShowPicker(false)} hitSlop={12}>
                    <Text style={styles.pickerDone}>Done</Text>
                  </Pressable>
                </View>
                <DateTimePicker
                  value={dob ?? maxDob}
                  mode="date"
                  display="spinner"
                  themeVariant="dark"
                  maximumDate={maxDob}
                  minimumDate={minDob}
                  onChange={onPickerChange}
                  textColor={COLORS.textPrimary}
                  style={styles.picker}
                />
              </Pressable>
            </Pressable>
          </Modal>
        ) : (
          showPicker && (
            <DateTimePicker
              value={dob ?? maxDob}
              mode="date"
              display="default"
              maximumDate={maxDob}
              minimumDate={minDob}
              onChange={onPickerChange}
            />
          )
        )}

        {/* Fixed CTA — hidden while the keypad is up. */}
        {!kbVisible && (
          <View style={[styles.ctaWrap, { paddingBottom: insets.bottom + 20 }]}>
            <OnboardingButton label="Continue" onPress={handleContinue} disabled={!canContinue} />
          </View>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.appBlack },
  scroll: { paddingHorizontal: rs.ms(24) },

  header: { paddingHorizontal: rs.ms(24), paddingVertical: SPACING.lg },
  backBtn: {
    width: rs.ms(40), height: rs.ms(40), borderRadius: rs.ms(12),
    backgroundColor: EFFECTS.glassFill,
    borderWidth: 1, borderColor: COLORS.stroke,
    justifyContent: 'center', alignItems: 'center',
  },

  titleBlock: { marginTop: SPACING.lg, marginBottom: SPACING.xl },
  title: {
    fontFamily: FONTS.semiBold, fontSize: rs.fs(28),
    color: COLORS.textPrimary, lineHeight: rs.fs(36),
  },
  subtitle: {
    fontFamily: FONTS.regular, fontSize: rs.fs(14),
    color: COLORS.textSecondary, marginTop: SPACING.sm, lineHeight: rs.fs(21),
  },

  fieldLabel: {
    fontFamily: FONTS.medium, fontSize: rs.fs(11),
    color: COLORS.mutedText, letterSpacing: 1.5, marginBottom: SPACING.md,
  },
  fieldLabelSpaced: { marginTop: SPACING.xl },

  inputWrap: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#0D0D0F',
    borderRadius: rs.ms(14), paddingHorizontal: rs.ms(14), height: rs.ms(52), gap: rs.ms(10),
    borderWidth: 1, borderColor: 'rgba(70,70,82,1)',
  },
  inputWrapError: { borderColor: COLORS.danger },
  input: {
    flex: 1, fontFamily: FONTS.medium, fontSize: rs.fs(15), color: COLORS.textPrimary,
  },

  /* Gender */
  genderGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: rs.ms(10) },
  genderCell: { width: '47.5%' },
  genderChip: {
    flexDirection: 'row', alignItems: 'center', gap: rs.ms(8),
    height: rs.ms(52), borderRadius: rs.ms(14), paddingHorizontal: rs.ms(14),
  },
  genderChipDefault: {
    backgroundColor: EFFECTS.glassFill,
    borderWidth: 1, borderColor: COLORS.stroke,
  },
  genderChipActive: {
    backgroundColor: '#0D0D0F',
    borderWidth: 1, borderColor: 'transparent', overflow: 'hidden',
  },
  topBorderLine: { position: 'absolute', top: 0, left: '15%', right: '15%', height: rs.ms(2) },
  genderLabel: {
    fontFamily: FONTS.medium, fontSize: rs.fs(13), color: COLORS.textSecondary,
  },
  genderLabelActive: { color: '#FFFFFF' },

  /* DOB */
  dobValue: {
    flex: 1, fontFamily: FONTS.medium, fontSize: rs.fs(15), color: COLORS.textPrimary,
  },
  dobPlaceholder: { color: COLORS.mutedText },
  dobHint: {
    fontFamily: FONTS.regular, fontSize: rs.fs(12),
    color: COLORS.mutedText, marginTop: SPACING.sm,
  },

  /* DOB picker sheet (iOS) */
  pickerBackdrop: {
    flex: 1, justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  pickerSheet: {
    backgroundColor: '#0D0D0F',
    borderTopLeftRadius: rs.ms(20), borderTopRightRadius: rs.ms(20),
    borderTopWidth: 1, borderColor: COLORS.stroke,
    paddingTop: SPACING.md,
  },
  pickerHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg, paddingVertical: SPACING.sm,
  },
  pickerTitle: { fontFamily: FONTS.medium, fontSize: rs.fs(15), color: COLORS.textPrimary },
  pickerDone: { fontFamily: FONTS.semiBold, fontSize: rs.fs(15), color: COLORS.neonPink },
  picker: { alignSelf: 'center', width: '90%', height: rs.ms(320) },
  errorText: {
    fontFamily: FONTS.regular, fontSize: rs.fs(12),
    color: COLORS.danger, marginTop: SPACING.sm,
  },

  ctaWrap: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    paddingHorizontal: rs.ms(24), paddingTop: rs.ms(16),
    backgroundColor: COLORS.appBlack,
    borderTopWidth: 1, borderTopColor: COLORS.stroke,
  },
});
