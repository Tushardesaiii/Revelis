import React, { useState } from 'react';
import { View, ScrollView, Pressable, Image, StyleSheet, KeyboardAvoidingView, Platform, ActivityIndicator, Alert } from 'react-native';
import { Text, TextInput } from '@/components/ui/AppText';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInDown } from 'react-native-reanimated';
import * as haptics from '@/lib/haptics';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { Asset } from 'expo-asset';
import { COLORS, SPACING, RADIUS, FONTS, TYPOGRAPHY } from '@/constants/theme';
import { SCREEN_PADDING } from '@/constants/layout';
import { INTEREST_OPTIONS } from '@/constants/interests';
import { ScreenHeader, GradientButton } from '@/components/ui';
import { IconCamera, IconCheck } from '@/components/icons';
import { useAuthStore, type Gender } from '@/stores/auth.store';
import { userService } from '@/services';
import { PRESET_AVATARS, resolveAvatarUri } from '@/services/mock/images';
import type { User } from '@/types';
import * as rs from '@/lib/responsive';

const GENDERS: { id: Gender; label: string }[] = [
  { id: 'male', label: 'Male' },
  { id: 'female', label: 'Female' },
  { id: 'non-binary', label: 'Non-binary' },
  { id: 'undisclosed', label: 'Prefer not to say' },
];

export default function EditProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const storeUser = useAuthStore((s) => s.user);
  const storeProfile = useAuthStore((s) => s.profile);
  const isLoading = useAuthStore((s) => s.isLoading);
  const { updateProfile, setUserAvatar, setCity, setProfileDetails, setInterests } = useAuthStore();

  const USER = storeUser ?? ({ id: '', name: '', email: '', phone: '', city: '', avatar: '', interests: [] } as unknown as User);

  const [avatar, setAvatar] = useState(USER.avatar);
  const [uploading, setUploading] = useState(false);
  // While a preset tile is uploading we mark its source uri so only that tile
  // shows a spinner (the gallery flow uses the main `uploading` badge instead).
  const [pendingPreset, setPendingPreset] = useState<string | null>(null);
  // The preset tile to highlight as chosen. Cleared when the user uploads their
  // own photo, since the stored avatar URL no longer maps back to a preset.
  const [activePreset, setActivePreset] = useState<string | null>(null);
  const [name, setName] = useState(storeProfile.fullName || USER.name);
  const [email, setEmail] = useState(USER.email);
  const [phone, setPhone] = useState(USER.phone);
  const [city, setCityField] = useState(USER.city);
  // Fall back to the backend-hydrated user (USER.*) when the in-memory onboarding
  // details are empty — e.g. right after a fresh sign-in, where `storeProfile`
  // resets but the server profile (name/gender/dob) is restored onto `user`.
  const [dob, setDob] = useState(storeProfile.dob || USER.dob || '');
  const [gender, setGender] = useState<Gender | null>(
    storeProfile.gender ?? ((USER.gender as Gender) || null),
  );
  const [interests, setInterestsField] = useState<string[]>(USER.interests ?? []);

  // Resize to 400×400, compress, and upload — returns the stored avatar URL.
  // Shared by the gallery picker and the preset tiles so both end up with a
  // durable, server-hosted avatar (not a device-local file:// uri).
  const processAndUpload = async (sourceUri: string): Promise<string> => {
    const out = await ImageManipulator.manipulateAsync(
      sourceUri,
      // NOT scaled: this is the uploaded image's pixel resolution, not a layout
      // size. Scaling it would make the stored avatar's dimensions depend on
      // which phone happened to upload it.
      [{ resize: { width: 400, height: 400 } }],
      { compress: 0.6, format: ImageManipulator.SaveFormat.JPEG, base64: true },
    );
    if (!out.base64) throw new Error('Could not read image');
    return userService.uploadAvatar(USER.id, out.base64, 'image/jpeg');
  };

  // Pick a photo from the device gallery, square-crop + compress it, then upload.
  const pickFromGallery = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Permission needed', 'Allow photo access to choose a profile picture.');
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 1,
      });
      if (res.canceled || !res.assets?.[0]) return;
      haptics.tap();
      setUploading(true);
      const url = await processAndUpload(res.assets[0].uri);
      setAvatar(url);
      setActivePreset(null);
      // Commit globally + to disk right away so the new photo shows on Home and
      // Profile immediately and persists across sign-out — no "Save" required.
      await setUserAvatar(url);
      haptics.success();
    } catch (e: any) {
      Alert.alert('Upload failed', e?.message || 'Could not set that photo. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  // Select one of the bundled preset avatars. We upload its bytes (rather than
  // storing the bundled file:// uri) so the avatar survives on the server and
  // renders on other devices.
  const selectPreset = async (sourceUri: string) => {
    if (pendingPreset || uploading) return;
    try {
      haptics.tap();
      setPendingPreset(sourceUri);
      // Bundled assets resolve to a metro http:// uri in dev; download to a local
      // file first so ImageManipulator can always read the bytes.
      const asset = Asset.fromURI(sourceUri);
      await asset.downloadAsync();
      const url = await processAndUpload(asset.localUri ?? sourceUri);
      setAvatar(url);
      setActivePreset(sourceUri);
      // Persist the picked preset immediately (global store + disk), so choosing
      // a default sticks the same way a custom upload does.
      await setUserAvatar(url);
      haptics.success();
    } catch (e: any) {
      Alert.alert('Could not set avatar', e?.message || 'Please try again.');
    } finally {
      setPendingPreset(null);
    }
  };

  const toggleInterest = (id: string) => {
    haptics.tap();
    setInterestsField((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id],
    );
  };

  const handleSave = async () => {
    // NOTE: avatar is intentionally NOT sent here. It was already persisted —
    // both server-side (POST /consumer/avatar → durable CDN URL) and in the
    // global store/disk (setUserAvatar) — the moment it was picked. The profile
    // PATCH response still carries that saved avatarUrl, so the user stays in sync.
    await updateProfile({
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
      city: city.trim(),
      interests,
    });
    setCity(city.trim());
    setInterests(interests);
    setProfileDetails({ fullName: name.trim(), email: email.trim(), gender, dob });
    haptics.success();
    router.back();
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <ScreenHeader title="Edit Profile" onBack={() => router.back()} />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={insets.top + 8}
      >
        <ScrollView
          contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 120 }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Avatar */}
          <Animated.View entering={FadeInDown.duration(400)} style={styles.avatarSection}>
            <Pressable style={styles.avatarWrap} onPress={pickFromGallery} accessibilityRole="button" accessibilityLabel="Change profile photo">
              <Image source={{ uri: resolveAvatarUri(avatar, USER.id || USER.phone) }} style={styles.avatarImg} />
              <View style={styles.avatarCamBadge}>
                {uploading ? <ActivityIndicator size="small" color={COLORS.white} /> : <IconCamera size={rs.ms(14)} color={COLORS.white} />}
              </View>
            </Pressable>
            <Text style={styles.avatarHint}>Tap to upload, or pick one below</Text>
            <View style={styles.avatarRow}>
              {/* Upload-from-gallery tile */}
              <Pressable onPress={pickFromGallery} style={[styles.avatarOption, styles.galleryTile]} accessibilityRole="button" accessibilityLabel="Choose from gallery">
                <IconCamera size={rs.ms(20)} color={COLORS.neonPink} />
              </Pressable>
              {PRESET_AVATARS.map((uri) => {
                const active = uri === activePreset;
                const loading = uri === pendingPreset;
                return (
                  <Pressable
                    key={uri}
                    onPress={() => selectPreset(uri)}
                    disabled={!!pendingPreset || uploading}
                    style={[styles.avatarOption, active && styles.avatarOptionActive]}
                    accessibilityRole="button"
                    accessibilityLabel="Use this avatar"
                    accessibilityState={{ selected: active }}
                  >
                    <Image source={{ uri }} style={styles.avatarOptionImg} />
                    {loading && (
                      <View style={styles.avatarOptionLoading}>
                        <ActivityIndicator size="small" color={COLORS.white} />
                      </View>
                    )}
                    {active && !loading && (
                      <View style={styles.avatarOptionCheck}>
                        <IconCheck size={rs.ms(12)} color={COLORS.white} />
                      </View>
                    )}
                  </Pressable>
                );
              })}
            </View>
          </Animated.View>

          {/* Text fields */}
          <Field label="Full Name" value={name} onChangeText={setName} placeholder="Your name" />
          <Field
            label="Email"
            value={email}
            onChangeText={setEmail}
            placeholder="you@email.com"
            keyboardType="email-address"
            autoCapitalize="none"
          />
          <Field
            label="Phone"
            value={phone}
            onChangeText={setPhone}
            placeholder="+91 98765 43210"
            keyboardType="phone-pad"
          />
          <Field label="City" value={city} onChangeText={setCityField} placeholder="Your city" />
          <Field
            label="Date of Birth"
            value={dob}
            onChangeText={setDob}
            placeholder="YYYY-MM-DD"
          />

          {/* Gender */}
          <View style={styles.fieldBlock}>
            <Text style={styles.fieldLabel}>Gender</Text>
            <View style={styles.chipWrap}>
              {GENDERS.map((g) => {
                const active = gender === g.id;
                return (
                  <Pressable
                    key={g.id}
                    onPress={() => {
                      haptics.tap();
                      setGender(g.id);
                    }}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {g.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Interests */}
          <View style={styles.fieldBlock}>
            <Text style={styles.fieldLabel}>Interests</Text>
            <View style={styles.chipWrap}>
              {INTEREST_OPTIONS.map(({ id, label }) => {
                const active = interests.includes(id);
                return (
                  <Pressable
                    key={id}
                    onPress={() => toggleInterest(id)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Save */}
      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + SPACING.md }]}>
        <GradientButton
          title="Save Changes"
          onPress={handleSave}
          size="lg"
          fullWidth
          loading={isLoading}
          holo
          shimmer
        />
      </View>
    </View>
  );
}

interface FieldProps {
  label: string;
  value: string;
  onChangeText: (t: string) => void;
  placeholder?: string;
  keyboardType?: 'default' | 'email-address' | 'phone-pad';
  autoCapitalize?: 'none' | 'sentences' | 'words';
}

function Field({ label, value, onChangeText, placeholder, keyboardType = 'default', autoCapitalize = 'sentences' }: FieldProps) {
  return (
    <View style={styles.fieldBlock}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={COLORS.mutedText}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        selectionColor={COLORS.neonPink}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.appBlack,
  },
  scrollContent: {
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: SPACING.md,
  },

  // Avatar
  avatarSection: {
    alignItems: 'center',
    marginBottom: SPACING.xl,
  },
  avatarWrap: {
    width: rs.ms(100),
    height: rs.ms(100),
    marginBottom: SPACING.sm,
  },
  avatarImg: {
    width: rs.ms(100),
    height: rs.ms(100),
    borderRadius: rs.ms(50),
    backgroundColor: COLORS.glassCard,
    borderWidth: 2,
    borderColor: COLORS.neonPink,
  },
  avatarCamBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: rs.ms(30),
    height: rs.ms(30),
    borderRadius: rs.ms(15),
    backgroundColor: COLORS.royalPurple,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: COLORS.appBlack,
  },
  avatarHint: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    marginBottom: SPACING.md,
  },
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: SPACING.sm,
    paddingHorizontal: SPACING.xs,
  },
  avatarOption: {
    width: rs.ms(52),
    height: rs.ms(52),
    borderRadius: rs.ms(26),
    padding: rs.ms(2),
    borderWidth: 2,
    borderColor: 'transparent',
  },
  galleryTile: {
    alignItems: 'center',
    justifyContent: 'center',
    borderColor: COLORS.neonPink,
    borderStyle: 'dashed',
    backgroundColor: `${COLORS.neonPink}14`,
  },
  avatarOptionActive: {
    borderColor: COLORS.neonPink,
  },
  avatarOptionImg: {
    width: '100%',
    height: '100%',
    borderRadius: rs.ms(24),
    backgroundColor: COLORS.glassCard,
  },
  avatarOptionLoading: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: rs.ms(24),
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  avatarOptionCheck: {
    position: 'absolute',
    bottom: rs.ms(-2),
    right: rs.ms(-2),
    width: rs.ms(20),
    height: rs.ms(20),
    borderRadius: rs.ms(10),
    backgroundColor: COLORS.neonPink,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: COLORS.appBlack,
  },

  // Fields
  fieldBlock: {
    marginBottom: SPACING.lg,
  },
  fieldLabel: {
    ...TYPOGRAPHY.label,
    color: COLORS.textSecondary,
    marginBottom: SPACING.sm,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  input: {
    backgroundColor: COLORS.glassCard,
    borderWidth: 1,
    borderColor: COLORS.stroke,
    borderRadius: RADIUS.card,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    fontFamily: FONTS.regular,
    fontSize: rs.fs(15),
    color: COLORS.textPrimary,
  },

  // Chips
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  chip: {
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: COLORS.stroke,
    backgroundColor: COLORS.glassCard,
  },
  chipActive: {
    borderColor: COLORS.neonPink,
    backgroundColor: `${COLORS.neonPink}1A`,
  },
  chipText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  chipTextActive: {
    color: COLORS.neonPink,
  },

  // Bottom bar
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: SPACING.md,
    backgroundColor: COLORS.appBlack,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.stroke,
  },
});
