import React, { useState } from 'react';
import { View, ScrollView, Pressable, StyleSheet, Alert, Image, ActivityIndicator } from 'react-native';
import { Text } from '@/components/ui/AppText';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as haptics from '@/lib/haptics';
import { COLORS, SPACING, RADIUS, FONTS } from '@/constants/theme';
import { SCREEN_PADDING } from '@/constants/layout';
import { GlassBackButton } from '@/components/ui';
import {
  IconChevronRight,
  IconTrash,
  IconHelp,
  IconSafety,
  IconChat,
} from '@/components/icons';
import { useAuthStore } from '@/stores/auth.store';
import { authService } from '@/services';
import * as rs from '@/lib/responsive';

export default function HelpSupportScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const logout = useAuthStore((s) => s.logout);
  const [deleting, setDeleting] = useState(false);

  const performDelete = async () => {
    if (deleting) return;
    setDeleting(true);
    haptics.warning();
    try {
      // Server-side erasure of the account + all personal data, then a full local
      // sign-out. The phone number is released server-side, so signing back in
      // with the same number starts onboarding as a brand-new user.
      await authService.deleteAccount();
      await logout();
      haptics.success();
      router.replace('/(auth)/login' as any);
    } catch (err: any) {
      setDeleting(false);
      haptics.error();
      Alert.alert(
        'Could not delete account',
        err?.message || 'Something went wrong. Please check your connection and try again.',
      );
    }
  };

  const handleDeleteAccount = () => {
    // First confirmation — states the consequence.
    Alert.alert(
      'Delete Account',
      'This will permanently delete your account and all associated data — bookings history, profile, matches and preferences. This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Continue',
          style: 'destructive',
          onPress: () => {
            // Second, final confirmation — a deliberate double-check like production apps.
            Alert.alert(
              'Are you absolutely sure?',
              'There is no going back. Your account cannot be recovered after this.',
              [
                { text: 'Keep my account', style: 'cancel' },
                { text: 'Delete forever', style: 'destructive', onPress: performDelete },
              ],
            );
          },
        },
      ],
    );
  };

  const HELP_OPTIONS = [
    { title: 'Chat with Revelis AI', sub: 'Get instant interactive support', Icon: IconChat, iconColor: COLORS.royalPurple, route: '/(tabs)/reveli-ai' },
    { title: 'Safe Event Guide', sub: 'Learn about safety contacts and SOS features', Icon: IconSafety, iconColor: COLORS.neonPink, route: '/safety' },
  ];

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {/* Immersive Stack Header (same as Revelis Chat) */}
      <View style={styles.header}>
        <GlassBackButton onPress={() => router.back()} />
        <View style={styles.headerInfo}>
          <Image
            source={require('../../assets/app-logo.png')}
            style={styles.headerLogo}
            resizeMode="contain"
          />
          <Text style={styles.headerTitle}>Help & Support</Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + SPACING.xxl }]}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        <Animated.View entering={FadeInDown.delay(100).duration(400)} style={styles.introSection}>
          <Text style={styles.introTitle}>How can we help you?</Text>
          <Text style={styles.introSubtitle}>Select a topic below or reach out to our team.</Text>
        </Animated.View>

        {/* Help Options List */}
        {HELP_OPTIONS.map((item, index) => (
          <Animated.View
            key={item.title}
            entering={FadeInDown.delay(200 + index * 50).duration(300)}
            style={styles.menuItemWrap}
          >
            <Pressable
              style={styles.menuItemInner}
              onPress={() => {
                haptics.tap();
                if (item.route) router.push(item.route as any);
              }}
            >
              <View style={[styles.menuIconWrap, { backgroundColor: `${item.iconColor}14` }]}>
                <item.Icon size={rs.ms(18)} color={item.iconColor} />
              </View>
              <View style={styles.menuTextWrap}>
                <Text style={styles.menuTitle}>{item.title}</Text>
                <Text style={styles.menuSub}>{item.sub}</Text>
              </View>
              <IconChevronRight size={rs.ms(16)} color={COLORS.mutedText} />
            </Pressable>
          </Animated.View>
        ))}

        {/* Danger Zone (Delete Account Option) */}
        <Animated.View entering={FadeInDown.delay(400).duration(400)} style={styles.dangerSection}>
          <Text style={styles.dangerHeading}>Danger Zone</Text>
          <View style={styles.menuItemDangerWrap}>
            <Pressable
              style={[styles.menuItemInner, deleting && { opacity: 0.6 }]}
              disabled={deleting}
              onPress={() => {
                haptics.tap();
                handleDeleteAccount();
              }}
            >
              <View style={[styles.menuIconWrap, { backgroundColor: 'rgba(255, 59, 95, 0.08)' }]}>
                <IconTrash size={rs.ms(18)} color={COLORS.danger} />
              </View>
              <View style={styles.menuTextWrap}>
                <Text style={styles.menuDangerTitle}>Delete Account</Text>
                <Text style={styles.menuSub}>
                  {deleting ? 'Deleting your account…' : 'Permanently delete all your profile data'}
                </Text>
              </View>
              {deleting ? (
                <ActivityIndicator size="small" color={COLORS.danger} />
              ) : (
                <IconChevronRight size={rs.ms(16)} color={COLORS.danger} />
              )}
            </Pressable>
          </View>
        </Animated.View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.appBlack,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SCREEN_PADDING,
    height: rs.ms(64),
    gap: SPACING.md,
    backgroundColor: COLORS.appBlack,
    paddingBottom: rs.ms(4),
  },
  headerInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs.ms(8),
  },
  headerLogo: {
    width: rs.ms(28),
    height: rs.ms(28),
  },
  headerTitle: {
    fontFamily: FONTS.semiBold,
    fontSize: rs.fs(17),
    color: COLORS.textPrimary,
  },
  scrollContent: {
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: SPACING.xl,
  },
  introSection: {
    marginBottom: SPACING.xl,
  },
  introTitle: {
    fontFamily: FONTS.semiBold,
    fontSize: rs.fs(24),
    color: COLORS.textPrimary,
    marginBottom: rs.ms(6),
  },
  introSubtitle: {
    fontFamily: FONTS.regular,
    fontSize: rs.fs(14),
    color: COLORS.textSecondary,
  },
  menuItemWrap: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: RADIUS.card,
    marginBottom: SPACING.sm,
  },
  menuItemInner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.lg,
  },
  menuIconWrap: {
    width: rs.ms(36),
    height: rs.ms(36),
    borderRadius: rs.ms(18),
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SPACING.md,
  },
  menuTextWrap: {
    flex: 1,
  },
  menuTitle: {
    fontFamily: FONTS.semiBold,
    fontSize: rs.fs(15),
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  menuSub: {
    fontFamily: FONTS.regular,
    fontSize: rs.fs(11),
    color: COLORS.mutedText,
    marginTop: rs.ms(2),
  },
  dangerSection: {
    marginTop: SPACING.xl,
  },
  dangerHeading: {
    fontFamily: FONTS.semiBold,
    fontSize: rs.fs(14),
    color: COLORS.mutedText,
    textTransform: 'uppercase',
    letterSpacing: 1.5,
    marginBottom: SPACING.md,
  },
  menuItemDangerWrap: {
    backgroundColor: 'rgba(255, 59, 95, 0.02)',
    borderWidth: 1,
    borderColor: 'rgba(255, 59, 95, 0.15)',
    borderRadius: RADIUS.card,
  },
  menuDangerTitle: {
    fontFamily: FONTS.semiBold,
    fontSize: rs.fs(15),
    fontWeight: '600',
    color: COLORS.danger,
  },
});
