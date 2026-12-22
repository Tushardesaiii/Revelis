import React, { useCallback, useEffect, useState } from 'react';
import { View, Pressable, StyleSheet, ActivityIndicator } from 'react-native';
import { Text } from '@/components/ui/AppText';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  runOnJS,
  FadeInDown,
} from 'react-native-reanimated';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as haptics from '@/lib/haptics';
import { COLORS, GRADIENTS, TYPOGRAPHY, SPACING, RADIUS } from '@/constants/theme';
import { SCREEN_PADDING, SCREEN_WIDTH } from '@/constants/layout';
import { GlassCard, GradientText, Chip, SafeAreaWrapper, ScreenHeader } from '@/components/ui';
import { IconClose, IconChat, IconTicket, IconSafety, IconCheck, IconLock, ReveliLogo } from '@/components/icons';
import { garbaBuddyService, CURRENT_USER_ID } from '@/services';
import type { GarbaBuddy } from '@/types';
import * as rs from '@/lib/responsive';

const CARD_WIDTH = SCREEN_WIDTH - SCREEN_PADDING * 2;
const CARD_HEIGHT = 480;
const AVATAR_COLORS = [COLORS.neonPink, COLORS.electricBlue, COLORS.royalPurple, COLORS.cyanGlow, COLORS.violet];

const CHAT_BTN_BORDER = [
  'rgba(10,10,15,0)',
  '#FF4FA3',
  'rgba(255,79,163,0.35)',
  'rgba(10,10,15,0)',
] as const;

const MOCK_BUDDIES: GarbaBuddy[] = [
  {
    id: '1', userId: 'u10', name: 'Ananya Verma', age: 23, city: 'Ahmedabad',
    avatar: '', bio: 'Dance enthusiast & festival lover',
    interests: ['Garba', 'Music', 'Food', 'Photography'],
    matchScore: 92, personalityTags: ['Energetic', 'Social', 'Garba Lover'],
    isVerified: true, privacyLevel: 'public',
  },
  {
    id: '2', userId: 'u11', name: 'Ravi Deshmukh', age: 26, city: 'Surat',
    avatar: '', bio: 'Weekend warrior, garba nights are the best',
    interests: ['Garba', 'Travel', 'Cricket', 'Cooking'],
    matchScore: 85, personalityTags: ['Chill', 'Friendly', 'Night Owl'],
    isVerified: true, privacyLevel: 'friends',
  },
  {
    id: '3', userId: 'u12', name: 'Meera Shah', age: 24, city: 'Ahmedabad',
    avatar: '', bio: 'First time at a big garba event!',
    interests: ['Music', 'Dance', 'Art'],
    matchScore: 78, personalityTags: ['Creative', 'Introvert', 'Music Lover'],
    isVerified: false, privacyLevel: 'public',
  },
];

interface TrustItem {
  icon: React.ReactNode;
  label: string;
  desc: string;
}

const TRUST_ITEMS: TrustItem[] = [
  { icon: <IconCheck size={rs.ms(14)} color={COLORS.success} />, label: 'Verified', desc: 'ID + phone verified' },
  { icon: <IconSafety size={rs.ms(14)} color={COLORS.neonPink} />, label: 'Women safety mode', desc: 'Secure & private' },
  { icon: <IconLock size={rs.ms(14)} color={COLORS.electricBlue} />, label: 'Mutual interest only', desc: 'Both must accept' },
];

function BuddyCard({ buddy, isNew }: { buddy: GarbaBuddy; isNew: boolean }) {
  const colorIndex = buddy.name.charCodeAt(0) % AVATAR_COLORS.length;
  const bgColor = AVATAR_COLORS[colorIndex];

  return (
    <GlassCard hasBorder borderColors={[...GRADIENTS.neonBorder]} borderRadius={RADIUS.card}>
      <View style={styles.card}>
        {/* Photo placeholder */}
        <View style={[styles.photoArea, { backgroundColor: bgColor }]}>
          <Text style={styles.photoInitial}>{buddy.name.charAt(0)}</Text>
          {isNew && (
            <View style={styles.newBadge}>
              <Text style={styles.newBadgeText}>New here</Text>
            </View>
          )}
        </View>

        {/* Info */}
        <View style={styles.cardInfo}>
          <View style={styles.nameRow}>
            <Text style={styles.buddyName}>{buddy.name}</Text>
            {buddy.isVerified && (
              <View style={styles.verifiedDot}>
                <IconCheck size={rs.ms(10)} color={COLORS.white} />
              </View>
            )}
            <Text style={styles.buddyAge}>{buddy.age}</Text>
          </View>
          <Text style={styles.buddyMeta}>{buddy.bio} | {buddy.city}</Text>

          {/* Personality tags */}
          <View style={styles.tagRow}>
            {buddy.personalityTags.map((tag) => (
              <View key={tag} style={styles.personalityTag}>
                <Text style={styles.personalityTagText}>{tag}</Text>
              </View>
            ))}
          </View>

          {/* Match indicator */}
          <View style={styles.matchRow}>
            <View style={styles.matchCircle}>
              <Text style={styles.matchPercent}>{buddy.matchScore}%</Text>
            </View>
            <View>
              <Text style={styles.matchLabel}>Event Match</Text>
              <Text style={styles.matchDesc}>Perfect vibe for this event</Text>
            </View>
          </View>

          {/* Interest chips */}
          <View style={styles.interestRow}>
            {buddy.interests.map((interest) => (
              <View key={interest} style={styles.interestChip}>
                <Text style={styles.interestText}>{interest}</Text>
              </View>
            ))}
          </View>
        </View>
      </View>
    </GlassCard>
  );
}

export default function GarbaBuddyScreen() {
  const { eventId } = useLocalSearchParams<{ eventId: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [buddies, setBuddies] = useState<GarbaBuddy[]>(MOCK_BUDDIES);
  const [currentIndex, setCurrentIndex] = useState(0);

  const currentBuddy = buddies[currentIndex] || null;

  const handleSkip = useCallback(() => {
    haptics.tap();
    if (currentIndex < buddies.length - 1) {
      setCurrentIndex((i) => i + 1);
    }
  }, [currentIndex, buddies.length]);

  const handleSayHi = useCallback(() => {
    haptics.tap();
    if (currentBuddy) {
      garbaBuddyService.sendRequest(CURRENT_USER_ID, currentBuddy.userId, eventId || '1');
    }
    if (currentIndex < buddies.length - 1) {
      setCurrentIndex((i) => i + 1);
    }
  }, [currentIndex, buddies.length, currentBuddy, eventId]);

  const handleInvite = useCallback(() => {
    haptics.success();
    if (currentIndex < buddies.length - 1) {
      setCurrentIndex((i) => i + 1);
    }
  }, [currentIndex, buddies.length]);

  if (!currentBuddy) {
    return (
      <SafeAreaWrapper>
        <ScreenHeader title="Find your Garba Buddy" showBack onBack={() => router.back()} />
        <View style={styles.emptyState}>
          <Text style={styles.emptyText}>No more profiles to show. Check back later!</Text>
        </View>
      </SafeAreaWrapper>
    );
  }

  return (
    <SafeAreaWrapper>
      <ScreenHeader title="" showBack onBack={() => router.back()} rightActions={<ReveliLogo size={rs.ms(28)} showGlow={false} />} />

      <View style={styles.container}>
        {/* Header text */}
        <View style={styles.headerText}>
          <GradientText text="Find your Garba Buddy" style={styles.heroTitle} />
          <Text style={styles.heroSubtitle}>
            Match with verified people who share your vibe
          </Text>
        </View>

        {/* Buddy card */}
        <Animated.View entering={FadeInDown.duration(400).springify()}>
          <BuddyCard buddy={currentBuddy} isNew={currentIndex === 2} />
        </Animated.View>

        {/* Action buttons */}
        <View style={styles.actionRow}>
          <Pressable
            style={styles.skipButton}
            onPress={handleSkip}
            accessibilityRole="button"
            accessibilityLabel="Skip"
            accessibilityHint="Skip this person and see the next one"
          >
            <IconClose size={rs.ms(28)} color={COLORS.textSecondary} />
          </Pressable>
          <Pressable
            style={styles.chatButton}
            onPress={handleSayHi}
            accessibilityRole="button"
            accessibilityLabel="Say hi"
            accessibilityHint="Send a chat request to this person"
          >
            <LinearGradient
              colors={CHAT_BTN_BORDER}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.chatButtonBorder}
            >
              <View style={styles.chatButtonInner}>
                <IconChat size={rs.ms(28)} color={COLORS.textPrimary} />
              </View>
            </LinearGradient>
          </Pressable>
          <Pressable
            style={styles.inviteButton}
            onPress={handleInvite}
            accessibilityRole="button"
            accessibilityLabel="Invite to event"
            accessibilityHint="Invite this person to the event"
          >
            <IconTicket size={rs.ms(28)} color={COLORS.cyanGlow} />
          </Pressable>
        </View>

        {/* Trust bar */}
        <View style={styles.trustBar}>
          {TRUST_ITEMS.map((item) => (
            <View key={item.label} style={styles.trustItem}>
              {item.icon}
              <View>
                <Text style={styles.trustLabel}>{item.label}</Text>
                <Text style={styles.trustDesc}>{item.desc}</Text>
              </View>
            </View>
          ))}
        </View>

        {/* Privacy note */}
        <Text style={styles.privacyNote}>
          Profiles only visible after mutual acceptance
        </Text>
      </View>
    </SafeAreaWrapper>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: SCREEN_PADDING,
  },
  headerText: {
    marginBottom: SPACING.xl,
  },
  heroTitle: {
    ...TYPOGRAPHY.title,
    fontWeight: '700',
  },
  heroSubtitle: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
    marginTop: SPACING.xs,
  },
  card: {
    overflow: 'hidden',
  },
  photoArea: {
    height: rs.ms(200),
    justifyContent: 'center',
    alignItems: 'center',
    borderTopLeftRadius: RADIUS.card - 2,
    borderTopRightRadius: RADIUS.card - 2,
  },
  photoInitial: {
    fontSize: rs.fs(64),
    fontWeight: '700',
    color: 'rgba(255,255,255,0.3)',
  },
  newBadge: {
    position: 'absolute',
    top: SPACING.md,
    left: SPACING.md,
    backgroundColor: COLORS.success,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.chip,
  },
  newBadgeText: {
    ...TYPOGRAPHY.label,
    fontWeight: '700',
    color: COLORS.white,
  },
  cardInfo: {
    padding: SPACING.lg,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  buddyName: {
    ...TYPOGRAPHY.title,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  verifiedDot: {
    width: rs.ms(18),
    height: rs.ms(18),
    borderRadius: rs.ms(9),
    backgroundColor: COLORS.electricBlue,
    justifyContent: 'center',
    alignItems: 'center',
  },
  buddyAge: {
    ...TYPOGRAPHY.body,
    color: COLORS.textSecondary,
  },
  buddyMeta: {
    ...TYPOGRAPHY.caption,
    color: COLORS.mutedText,
    marginTop: SPACING.xs,
  },
  tagRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginTop: SPACING.md,
  },
  personalityTag: {
    backgroundColor: `${COLORS.neonPink}1A`,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.chip,
  },
  personalityTagText: {
    ...TYPOGRAPHY.label,
    color: COLORS.neonPink,
    fontWeight: '600',
  },
  matchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    marginTop: SPACING.lg,
  },
  matchCircle: {
    width: rs.ms(48),
    height: rs.ms(48),
    borderRadius: rs.ms(24),
    borderWidth: 2,
    borderColor: COLORS.neonPink,
    justifyContent: 'center',
    alignItems: 'center',
  },
  matchPercent: {
    ...TYPOGRAPHY.bodySmall,
    fontWeight: '700',
    color: COLORS.neonPink,
  },
  matchLabel: {
    ...TYPOGRAPHY.bodySmall,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  matchDesc: {
    ...TYPOGRAPHY.caption,
    color: COLORS.mutedText,
  },
  interestRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginTop: SPACING.md,
    flexWrap: 'wrap',
  },
  interestChip: {
    borderWidth: 1,
    borderColor: COLORS.stroke,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.chip,
  },
  interestText: {
    ...TYPOGRAPHY.label,
    color: COLORS.textSecondary,
  },
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: SPACING.xl,
    marginTop: SPACING.xl,
  },
  skipButton: {
    width: rs.ms(56),
    height: rs.ms(56),
    borderRadius: rs.ms(28),
    borderWidth: 2,
    borderColor: COLORS.stroke,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.glassCard,
  },
  chatButton: {
    borderRadius: rs.ms(32),
  },
  chatButtonBorder: {
    width: rs.ms(64),
    height: rs.ms(64),
    borderRadius: rs.ms(32),
    padding: rs.ms(1.5),
  },
  chatButtonInner: {
    flex: 1,
    borderRadius: rs.ms(30.5),
    backgroundColor: '#0D0D0F',
    justifyContent: 'center',
    alignItems: 'center',
  },
  inviteButton: {
    width: rs.ms(56),
    height: rs.ms(56),
    borderRadius: rs.ms(28),
    borderWidth: 2,
    borderColor: COLORS.cyanGlow,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: `${COLORS.cyanGlow}1A`,
  },
  trustBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: SPACING.xxl,
    paddingHorizontal: SPACING.sm,
  },
  trustItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  trustLabel: {
    ...TYPOGRAPHY.label,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  trustDesc: {
    ...TYPOGRAPHY.label,
    color: COLORS.mutedText,
    fontSize: rs.fs(9),
  },
  privacyNote: {
    ...TYPOGRAPHY.caption,
    color: COLORS.mutedText,
    textAlign: 'center',
    marginTop: SPACING.lg,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: SCREEN_PADDING,
  },
  emptyText: {
    ...TYPOGRAPHY.body,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
});
