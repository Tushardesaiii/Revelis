import React, { useState, useCallback, useEffect } from 'react';
import { View, ScrollView, Pressable, Image, StyleSheet, Alert, Switch, Linking } from 'react-native';
import { Text, TextInput } from '@/components/ui/AppText';
import Animated, { FadeInDown } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient as SvgGradient, Stop, Circle } from 'react-native-svg';
import { useRouter, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as haptics from '@/lib/haptics';
import { COLORS, SPACING, RADIUS, FONTS, HOLO_SHIMMER } from '@/constants/theme';
import { SCREEN_PADDING } from '@/constants/layout';
import { GlassBackButton, BottomSheet, GradientButton, ShimmerBorder } from '@/components/ui';
import {
  IconChevronRight,
  IconCheck,
  IconWallet,
  IconDNA,
  IconPayment,
  IconHelp,
  IconTicket,
  IconStar,
  IconSafety,
  IconEdit,
  IconNotification,
  IconHeart,
} from '@/components/icons';
import { reviewService } from '@/services';
import { resolveAvatarUri } from '@/services/mock/images';
import { useAuthStore } from '@/stores/auth.store';
import { useNotificationPrefs } from '@/stores/notificationPrefs.store';
import { useTabBarStore } from '@/stores/tabbar.store';
import { useVibesProfileStore } from '@/stores/vibesProfile.store';
import { useWalletStore } from '@/stores/wallet.store';
import { COINS_LABEL, formatCoins } from '@/lib/coins';
import type { User } from '@/types';
import * as rs from '@/lib/responsive';

// SVG gradient ring — matches the artist / organizer detail screens.
const AVATAR_SIZE = 116;
const AVATAR_STROKE = 3;
const AVATAR_R = AVATAR_SIZE / 2 - AVATAR_STROKE / 2;
const AVATAR_IMG = AVATAR_SIZE - AVATAR_STROKE * 2;

const MENU_ITEM_H = 68;
const MENU_ITEM_R = RADIUS.card;

interface MenuItem {
  title: string;
  sub: string;
  Icon: any;
  right?: string;
  route?: string;
  action?: 'review';
}

const MENU_ITEMS: MenuItem[] = [
  { title: 'Interest DNA', sub: 'Your vibe, your events', Icon: IconDNA, route: '/(auth)/interest-dna?edit=1' },
  { title: 'Vibe Preferences', sub: 'Update what you like for matching', Icon: IconHeart, route: '/vibes/onboarding' },

  { title: COINS_LABEL, sub: 'Balance, history & transactions', Icon: IconWallet, route: '/wallet' },
  { title: 'Safety Center', sub: 'Emergency helplines & SOS', Icon: IconSafety, route: '/safety' },
  { title: 'Write a Review', sub: 'Share feedback on an event you attended', Icon: IconEdit, action: 'review' },
  { title: 'Help & Support', sub: 'FAQs, chat with us', Icon: IconHelp, route: '/help' },
];

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const setTabBarHidden = useTabBarStore((s) => s.setHidden);

  // Profile is a full-screen settings surface — hide the floating tab bar while
  // it's focused, and restore it when leaving.
  useFocusEffect(
    useCallback(() => {
      setTabBarHidden(true);
      return () => setTabBarHidden(false);
    }, [setTabBarHidden]),
  );
  const logout = useAuthStore((s) => s.logout);
  const storeUser = useAuthStore((s) => s.user);
  const USER = storeUser ?? ({ id: '', name: 'Guest', email: '', phone: '', city: '', avatar: '', interests: [] } as unknown as User);

  // Real wallet balance for the "Event Wallet" menu row preview.
  const walletBalance = useWalletStore((s) => s.balance);
  const loadWallet = useWalletStore((s) => s.loadWallet);
  useFocusEffect(
    useCallback(() => {
      if (storeUser) loadWallet(storeUser.id);
    }, [storeUser, loadWallet]),
  );

  // Review collection — captured silently from settings, never shown in-app.
  const [reviewSheet, setReviewSheet] = useState(false);
  const [reviewText, setReviewText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Trending notification preference.
  const notifEnabled = useNotificationPrefs((s) => s.enabled);
  const notifBusy = useNotificationPrefs((s) => s.busy);
  const hydrateNotif = useNotificationPrefs((s) => s.hydrate);
  const enableNotif = useNotificationPrefs((s) => s.enable);
  const disableNotif = useNotificationPrefs((s) => s.disable);

  useEffect(() => {
    hydrateNotif();
  }, [hydrateNotif]);

  const onToggleNotifications = async (value: boolean) => {
    haptics.tap();
    if (value) {
      const granted = await enableNotif(USER.city);
      if (!granted) {
        // Permission denied at OS level — guide the user to Settings.
        Alert.alert(
          'Turn on notifications',
          'Notifications are off for Reveli. Enable them in Settings to get a daily heads-up on events trending near you.',
          [
            { text: 'Not now', style: 'cancel' },
            { text: 'Open Settings', onPress: () => Linking.openSettings() },
          ],
        );
      } else {
        haptics.success();
      }
    } else {
      await disableNotif();
    }
  };

  const openReviewSheet = () => {
    haptics.tap();
    setReviewText('');
    setReviewSheet(true);
  };

  const submitReview = async () => {
    const text = reviewText.trim();
    if (text.length < 4 || submitting) return;
    setSubmitting(true);
    try {
      await reviewService.submitReview('e1', {
        userId: USER.id,
        eventId: 'e1',
        rating: 0,
        text,
        photos: [],
        isVerified: true,
        categories: { crowd: 0, sound: 0, safety: 0, parking: 0, value: 0 },
      });
      haptics.success();
      setReviewSheet(false);
      setReviewText('');
      Alert.alert('Thanks for your feedback', 'Your review has been recorded.');
    } catch {
      haptics.error();
      Alert.alert('Something went wrong', 'Could not submit your review. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignOut = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        onPress: async () => {
          await logout();
          router.replace('/(auth)/login' as any);
        },
      },
    ]);
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {/* Immersive Stack Header (same as Revelis Chat without app logo) */}
      <View style={styles.header}>
        <GlassBackButton onPress={() => router.replace('/(tabs)/home')} />
        <View style={styles.headerInfo}>
          <Text style={styles.headerTitle}>Profile</Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 40 }]}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        {/* Avatar + Name + Location */}
        <Animated.View
          entering={FadeInDown.delay(100).duration(400)}
          style={styles.avatarSection}
        >
          <View style={styles.avatarWrap}>
            <ShimmerBorder
              borderRadius={AVATAR_SIZE / 2}
              borderWidth={AVATAR_STROKE}
              innerColor={COLORS.appBlack}
              colors={HOLO_SHIMMER}
              spinDuration={4800}
              style={styles.avatarRingWrap}
              innerStyle={styles.avatarRingInner}
            >
              <Image source={{ uri: resolveAvatarUri(USER.avatar, USER.id || USER.phone) }} style={styles.avatarImg} />
            </ShimmerBorder>
          </View>
          <View style={styles.nameRow}>
            <Text style={styles.name}>{USER.name.split(' ')[0]}</Text>
            <View style={styles.verifiedIcon}>
              <IconCheck size={rs.ms(10)} color={COLORS.white} />
            </View>
          </View>
          <Text style={styles.location}>{USER.city}, Gujarat</Text>

          <Pressable
            style={styles.editProfileBtn}
            onPress={() => {
              haptics.tap();
              router.push('/edit-profile');
            }}
            accessibilityRole="button"
            accessibilityLabel="Edit profile"
          >
            <IconEdit size={rs.ms(14)} color={COLORS.neonPink} />
            <Text style={styles.editProfileText}>Edit Profile</Text>
          </Pressable>
        </Animated.View>

       

        {/* Trending notifications toggle */}
        <Animated.View entering={FadeInDown.delay(260).duration(300)}>
          <View style={styles.menuItem}>
            <View style={styles.menuItemContent}>
              <View style={styles.menuIconWrap}>
                <IconNotification size={rs.ms(18)} color={COLORS.white} />
              </View>
              <View style={styles.menuTextWrap}>
                <Text style={styles.menuTitle}>Trending Alerts</Text>
                <Text style={styles.menuSub} numberOfLines={1} ellipsizeMode="tail">
                  A daily heads-up on events trending near you
                </Text>
              </View>
              <Switch
                value={notifEnabled}
                onValueChange={onToggleNotifications}
                disabled={notifBusy}
                trackColor={{ false: 'rgba(255,255,255,0.12)', true: COLORS.neonPink }}
                thumbColor={COLORS.white}
                ios_backgroundColor="rgba(255,255,255,0.12)"
              />
            </View>
          </View>
        </Animated.View>

        {/* Menu List - Flat gray cards (matches ticket surface) */}
        {MENU_ITEMS.map((item, index) => (
          <Animated.View
            key={item.title}
            entering={FadeInDown.delay(300 + index * 40).duration(300)}
          >
            <Pressable
              style={styles.menuItem}
              onPress={() => {
                haptics.tap();
                if (item.action === 'review') {
                  openReviewSheet();
                } else if (item.route) {
                  router.push(item.route as any);
                }
              }}
            >
              <View style={styles.menuItemContent}>
                <View style={styles.menuIconWrap}>
                  <item.Icon size={rs.ms(18)} color={COLORS.white} />
                </View>
                <View style={styles.menuTextWrap}>
                  <Text style={styles.menuTitle}>{item.title}</Text>
                  <Text style={styles.menuSub} numberOfLines={1} ellipsizeMode="tail">
                    {item.sub}
                  </Text>
                </View>
                <View style={styles.menuRight}>
                  {item.title === COINS_LABEL ? (
                    <Text style={styles.menuRightText}>{formatCoins(walletBalance)} Coins</Text>
                  ) : item.right ? (
                    <Text style={styles.menuRightText}>{item.right}</Text>
                  ) : null}
                  <IconChevronRight size={rs.ms(16)} color={COLORS.mutedText} />
                </View>
              </View>
            </Pressable>
          </Animated.View>
        ))}

        {/* Sign Out - Frosted glassmorphic pressable */}
        <Animated.View entering={FadeInDown.delay(600).duration(400)} style={{ marginTop: SPACING.xl }}>
          <Pressable style={styles.accountActionBtn} onPress={handleSignOut}>
            <Text style={styles.signOutText}>Sign Out</Text>
          </Pressable>
        </Animated.View>
      </ScrollView>

      {/* Write-a-review collection sheet */}
      <BottomSheet
        isVisible={reviewSheet}
        onClose={() => setReviewSheet(false)}
        title="Write a Review"
        snapPoints={[52]}
      >
        <Text style={styles.reviewPrompt}>
          How was your last event? Your feedback helps us improve the experience.
        </Text>
        <TextInput
          style={styles.reviewInput}
          value={reviewText}
          onChangeText={setReviewText}
          placeholder="Share your experience..."
          placeholderTextColor={COLORS.mutedText}
          multiline
          textAlignVertical="top"
          selectionColor={COLORS.neonPink}
          maxLength={500}
        />
        <View style={styles.reviewActions}>
          <GradientButton
            title="Submit Review"
            onPress={submitReview}
            fullWidth
            size="lg"
            loading={submitting}
            disabled={reviewText.trim().length < 4}
          />
        </View>
      </BottomSheet>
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
  headerTitle: {
    fontFamily: FONTS.semiBold,
    fontSize: rs.fs(17),
    color: COLORS.textPrimary,
  },
  scrollContent: {
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: SPACING.lg,
  },

  // ── Avatar ──
  avatarSection: {
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  avatarWrap: {
    position: 'relative',
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    marginBottom: SPACING.md,
  },
  avatarRingWrap: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarRingInner: {
    width: AVATAR_IMG,
    height: AVATAR_IMG,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImg: {
    width: AVATAR_IMG,
    height: AVATAR_IMG,
    borderRadius: AVATAR_IMG / 2,
    backgroundColor: COLORS.glassCard,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  name: {
    fontFamily: FONTS.semiBold,
    fontSize: rs.fs(26),
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  verifiedIcon: {
    width: rs.ms(18),
    height: rs.ms(18),
    borderRadius: rs.ms(9),
    backgroundColor: COLORS.electricBlue,
    justifyContent: 'center',
    alignItems: 'center',
  },
  location: {
    fontFamily: FONTS.regular,
    fontSize: rs.fs(13),
    color: COLORS.textSecondary,
    marginTop: rs.ms(2),
  },
  editProfileBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
    marginTop: SPACING.md,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: COLORS.neonPink,
  },
  editProfileText: {
    fontFamily: FONTS.semiBold,
    fontSize: rs.fs(13),
    fontWeight: '600',
    color: COLORS.neonPink,
  },

  // ── Floating Badges ──
  badgesRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: SPACING.md,
    marginBottom: SPACING.xl,
  },
  badgeItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    paddingHorizontal: rs.ms(12),
    paddingVertical: rs.ms(6),
    borderRadius: RADIUS.full,
  },
  badgeIconWrap: {
    width: rs.ms(20),
    height: rs.ms(20),
    borderRadius: rs.ms(10),
    justifyContent: 'center',
    alignItems: 'center',
  },
  badgeText: {
    fontFamily: FONTS.medium,
    fontSize: rs.fs(12),
    color: COLORS.textPrimary,
  },

  // ── Menu Items (flat gray, matches ticket surface) ──
  menuItem: {
    height: MENU_ITEM_H,
    borderRadius: MENU_ITEM_R,
    backgroundColor: '#1C1C1E',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    justifyContent: 'center',
    marginBottom: SPACING.sm,
  },
  menuItemContent: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.xl,
  },
  menuIconWrap: {
    width: rs.ms(36),
    height: rs.ms(36),
    borderRadius: rs.ms(18),
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SPACING.md,
  },
  menuTextWrap: {
    flex: 1,
    marginRight: SPACING.md,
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
  menuRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  menuRightText: {
    fontFamily: FONTS.semiBold,
    fontSize: rs.fs(15),
    fontWeight: '600',
    color: COLORS.neonPink,
  },

  // ── Account Actions (Glassmorphic) ──
  accountActionBtn: {
    paddingVertical: SPACING.lg,
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.04)',
    borderRadius: RADIUS.card,
  },
  signOutText: {
    fontFamily: FONTS.semiBold,
    fontSize: rs.fs(15),
    fontWeight: '600',
    color: COLORS.textPrimary,
  },

  // ── Write-a-review sheet ──
  reviewPrompt: {
    fontFamily: FONTS.regular,
    fontSize: rs.fs(14),
    color: COLORS.textSecondary,
    lineHeight: rs.fs(21),
    marginBottom: SPACING.lg,
  },
  reviewInput: {
    minHeight: rs.ms(120),
    backgroundColor: '#0D0D0F',
    borderWidth: 1,
    borderColor: COLORS.stroke,
    borderRadius: RADIUS.card,
    padding: SPACING.lg,
    fontFamily: FONTS.regular,
    fontSize: rs.fs(15),
    color: COLORS.textPrimary,
  },
  reviewActions: {
    marginTop: SPACING.lg,
  },
});
