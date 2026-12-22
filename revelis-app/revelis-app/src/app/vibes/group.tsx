import React, { useEffect, useState } from 'react';
import { View, Image, Pressable, ScrollView, StyleSheet } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInDown, FadeIn } from 'react-native-reanimated';
import * as haptics from '@/lib/haptics';
import { COLORS, TYPOGRAPHY, SPACING, RADIUS, HOLO_SHIMMER } from '@/constants/theme';
import { SCREEN_PADDING } from '@/constants/layout';
import { GlassCard, GradientButton, SafeAreaWrapper, ScreenHeader, ShimmerBorder } from '@/components/ui';
import { Skeleton, SkeletonCircle } from '@/components/ui/Skeleton';
import {
  IconGroup,
  IconCheck,
  IconRefund,
} from '@/components/icons';
import type { VibeGroup, VibeProfile } from '@/types';
import { useVibesStore } from '@/stores/vibes.store';
import * as rs from '@/lib/responsive';

function MemberTile({ profile, isYou }: { profile?: VibeProfile; isYou?: boolean }) {
  if (isYou) {
    return (
      <View style={styles.memberTile}>
        <ShimmerBorder
          borderRadius={28}
          borderWidth={2}
          innerColor={COLORS.neonPink}
          colors={HOLO_SHIMMER}
          spinDuration={4800}
          style={styles.memberAvatar}
          innerStyle={styles.youAvatarInner}
        >
          <Text style={styles.youAvatarText}>You</Text>
        </ShimmerBorder>
        <Text style={styles.memberName} numberOfLines={1}>You</Text>
      </View>
    );
  }
  if (!profile) return null;
  return (
    <View style={styles.memberTile}>
      <Image source={{ uri: profile.avatar }} style={styles.memberAvatar} />
      <Text style={styles.memberName} numberOfLines={1}>{profile.name.split(' ')[0]}</Text>
    </View>
  );
}

export default function VibeGroupScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ eventId?: string; title?: string; poster?: string }>();
  const eventId = params.eventId ?? '';
  const title = params.title ?? 'Your Event';

  const { groups, joinGroup, changeGroup, groupChangesLeft, setAttendance } = useVibesStore();
  const [group, setGroup] = useState<VibeGroup | null>(groups[eventId] ?? null);
  // Brief "Finding your squad…" state before the match is revealed. Skipped if
  // the user already joined a group for this event earlier.
  const [searching, setSearching] = useState(() => !groups[eventId]);
  const [error, setError] = useState<string | null>(null);

  // Place the user into their best-vibe squad on first visit (real attendees),
  // then reveal. Returning users see their existing squad immediately.
  useEffect(() => {
    let cancelled = false;
    if (!groups[eventId]) {
      setSearching(true);
      joinGroup(eventId)
        .then((g) => {
          if (cancelled) return;
          if (g) setGroup(g);
        })
        .catch((e: any) => {
          if (cancelled) return;
          const msg = String(e?.message ?? '');
          setError(
            /booking|ticket/i.test(msg)
              ? 'You need a ticket for this event to join a Vibe squad.'
              : msg || "Couldn't find a squad right now. Please try again.",
          );
        })
        .finally(() => {
          if (!cancelled) setTimeout(() => setSearching(false), 600);
        });
    } else {
      setGroup(groups[eventId]);
      setSearching(false);
    }
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId]);

  const changesLeft = groupChangesLeft(eventId);

  const handleChange = async () => {
    if (changesLeft <= 0) {
      haptics.warning();
      return;
    }
    haptics.tap();
    const { group: next } = await changeGroup(eventId);
    if (next) setGroup(next);
  };

  // Commit to this squad — joining means you're going. (Membership was created
  // when the screen opened; this just confirms attendance.)
  const handleJoin = async () => {
    if (!group) return;
    haptics.success();
    await setAttendance(eventId, 'going');
    router.replace('/(tabs)/bookings');
  };

  if (error && !group) {
    return (
      <SafeAreaWrapper>
        <ScreenHeader title="Vibe squad" showBack onBack={() => router.back()} />
        <View style={[styles.content, styles.errorWrap]}>
          <View style={styles.loadingIcon}>
            <IconGroup size={rs.ms(36)} color={COLORS.mutedText} />
          </View>
          <Text style={styles.errorTitle}>Couldn&apos;t join a squad</Text>
          <Text style={styles.errorSub}>{error}</Text>
          <GradientButton title="Go back" onPress={() => router.back()} size="md" fullWidth />
        </View>
      </SafeAreaWrapper>
    );
  }

  if (searching || !group) {
    return (
      <SafeAreaWrapper>
        <ScreenHeader title="Finding your squad…" showBack onBack={() => router.back()} />
        <View style={styles.content}>
          {/* Branded matching moment */}
          <View style={styles.matchingHeader}>
            <View style={styles.loadingIcon}>
              <IconGroup size={rs.ms(36)} color={COLORS.neonPink} />
            </View>
            <Text style={styles.loadingText}>Matching you with a 50:50 squad…</Text>
            <Text style={styles.loadingSub}>Finding people who vibe with you for {title}</Text>
          </View>

          {/* Skeleton of the squad grid that's about to appear */}
          <Text style={styles.sectionTitle}>Members</Text>
          <GlassCard hasBorder={false} borderRadius={RADIUS.card}>
            <View style={styles.memberGrid}>
              {Array.from({ length: 8 }).map((_, i) => (
                <View key={i} style={styles.memberTile}>
                  <SkeletonCircle size={rs.ms(56)} raised style={{ marginBottom: SPACING.xs }} />
                  <Skeleton width={40} height={10} radius={5} raised />
                </View>
              ))}
            </View>
          </GlassCard>
        </View>
      </SafeAreaWrapper>
    );
  }

  return (
    <SafeAreaWrapper>
      <ScreenHeader
        title="Your Squad"
        showBack
        onBack={() => router.back()}
        rightActions={
          <View style={styles.changesChip}>
            <IconRefund size={rs.ms(13)} color={changesLeft > 0 ? COLORS.neonPink : COLORS.mutedText} />
            <Text style={[styles.changesChipText, changesLeft <= 0 && { color: COLORS.mutedText }]}>
              {changesLeft} left
            </Text>
          </View>
        }
      />

      <ScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + SPACING.xl }]}
      >
        {/* Event + squad summary */}
        <Animated.View entering={FadeInDown.duration(400)} style={styles.summary}>
          <Text style={styles.summaryLabel}>YOUR SQUAD FOR</Text>
          <Text style={styles.summaryTitle} numberOfLines={2}>{title}</Text>
        </Animated.View>

        {/* Members */}
        <Animated.View entering={FadeInDown.delay(150).duration(400)}>
          <Text style={styles.sectionTitle}>Members</Text>
          <GlassCard hasBorder={false} borderRadius={RADIUS.card}>
            <View style={styles.memberGrid}>
              <MemberTile isYou />
              {group.members.map((m) => (
                <MemberTile key={m.id} profile={m} />
              ))}
            </View>
          </GlassCard>
        </Animated.View>

        {/* Keep-after note */}
        <Animated.View entering={FadeIn.delay(300).duration(400)} style={styles.keepNote}>
          <IconCheck size={rs.ms(13)} color={COLORS.success} />
          <Text style={styles.keepNoteText}>
            Your squad stays together after the event. Every new event gets a fresh group.
          </Text>
        </Animated.View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + SPACING.md }]}>
        <View style={styles.footerActions}>
          <Pressable
            style={[styles.findAnotherWrap, changesLeft <= 0 && styles.findAnotherBtnDisabled]}
            onPress={handleChange}
            disabled={changesLeft <= 0}
            accessibilityRole="button"
            accessibilityLabel="Find another group"
          >
            <ShimmerBorder
              borderRadius={RADIUS.full}
              borderWidth={1.5}
              innerColor={COLORS.glassCard}
              spinDuration={3000}
              style={styles.findAnotherShimmer}
              innerStyle={styles.findAnotherInner}
            >
              <IconRefund size={rs.ms(18)} color={changesLeft <= 0 ? COLORS.mutedText : COLORS.textPrimary} />
              <Text style={[styles.findAnotherText, changesLeft <= 0 && { color: COLORS.mutedText }]}>
                {changesLeft > 0 ? 'Find another' : 'No changes'}
              </Text>
            </ShimmerBorder>
          </Pressable>
          <View style={styles.joinBtnWrap}>
            <GradientButton title="Join this squad" onPress={handleJoin} fullWidth size="lg" holo shimmer />
          </View>
        </View>
      </View>
    </SafeAreaWrapper>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: SCREEN_PADDING,
  },
  loading: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: SPACING.md,
    paddingHorizontal: SCREEN_PADDING,
  },
  matchingHeader: {
    alignItems: 'center',
    gap: SPACING.sm,
    paddingTop: SPACING.xxl,
    paddingBottom: SPACING.lg,
  },
  loadingIcon: {
    width: rs.ms(72),
    height: rs.ms(72),
    borderRadius: rs.ms(36),
    backgroundColor: `${COLORS.neonPink}1A`,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  loadingText: {
    ...TYPOGRAPHY.body,
    fontWeight: '600',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  loadingSub: {
    ...TYPOGRAPHY.caption,
    color: COLORS.mutedText,
    textAlign: 'center',
  },
  errorWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.md,
    paddingTop: SPACING.xxl,
  },
  errorTitle: {
    ...TYPOGRAPHY.body,
    fontWeight: '700',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  errorSub: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: SPACING.md,
  },
  // Event + squad summary (plain, no gradient card)
  summary: {
    marginBottom: SPACING.lg,
  },
  summaryLabel: {
    ...TYPOGRAPHY.label,
    color: COLORS.neonPink,
    fontWeight: '700',
    letterSpacing: 1,
  },
  summaryTitle: {
    ...TYPOGRAPHY.title,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginTop: rs.ms(2),
  },
  // Header "changes left" chip (top-right corner)
  changesChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs.ms(4),
    paddingHorizontal: SPACING.sm,
    paddingVertical: rs.ms(5),
    borderRadius: RADIUS.full,
    backgroundColor: `${COLORS.neonPink}1A`,
    borderWidth: 1,
    borderColor: `${COLORS.neonPink}55`,
  },
  changesChipText: {
    ...TYPOGRAPHY.label,
    color: COLORS.neonPink,
    fontWeight: '700',
  },

  // Members
  sectionTitle: {
    ...TYPOGRAPHY.body,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginTop: SPACING.xl,
    marginBottom: SPACING.md,
  },
  memberGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: SPACING.md,
  },
  memberTile: {
    width: '25%',
    alignItems: 'center',
    paddingVertical: SPACING.md,
  },
  memberAvatar: {
    width: rs.ms(56),
    height: rs.ms(56),
    borderRadius: rs.ms(28),
    backgroundColor: COLORS.stroke,
    marginBottom: SPACING.xs,
  },
  youAvatar: {
    backgroundColor: COLORS.neonPink,
    justifyContent: 'center',
    alignItems: 'center',
  },
  youAvatarInner: {
    width: rs.ms(52),
    height: rs.ms(52),
    alignItems: 'center',
    justifyContent: 'center',
  },
  youAvatarText: {
    ...TYPOGRAPHY.bodySmall,
    fontWeight: '700',
    color: COLORS.white,
  },
  memberName: {
    ...TYPOGRAPHY.caption,
    fontWeight: '600',
    color: COLORS.textPrimary,
    maxWidth: '90%',
  },

  // Keep note
  keepNote: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginTop: SPACING.xl,
    paddingHorizontal: SPACING.xs,
  },
  keepNoteText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.mutedText,
    flex: 1,
    lineHeight: rs.fs(18),
  },

  footer: {
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: SPACING.md,
    borderTopWidth: 1,
    borderTopColor: COLORS.stroke,
    backgroundColor: COLORS.appBlack,
  },
  footerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  findAnotherWrap: {
    flex: 1,
  },
  findAnotherShimmer: {
    width: '100%',
    borderRadius: RADIUS.full,
  },
  findAnotherInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    paddingVertical: SPACING.md + 2,
  },
  findAnotherBtnDisabled: {
    opacity: 0.6,
  },
  findAnotherText: {
    ...TYPOGRAPHY.bodySmall,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  joinBtnWrap: {
    flex: 1.4,
  },
});
