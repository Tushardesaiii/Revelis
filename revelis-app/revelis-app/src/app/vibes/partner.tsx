import React, { useCallback, useEffect, useState } from 'react';
import { View, Image, Pressable, StyleSheet } from 'react-native';
import { Text } from '@/components/ui/AppText';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  interpolate,
  runOnJS,
  Extrapolation,
  FadeIn,
  FadeInDown,
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as haptics from '@/lib/haptics';
import { COLORS, TYPOGRAPHY, SPACING, RADIUS, HOLO_SHIMMER } from '@/constants/theme';
import { SCREEN_PADDING, SCREEN_WIDTH } from '@/constants/layout';
import { GlassCard, GradientButton, SafeAreaWrapper, ScreenHeader, ShimmerBorder } from '@/components/ui';
import { IconClose, IconHeart, IconCheck, IconChat, IconLock, IconRefund } from '@/components/icons';
import type { PartnerMatch, SwipeDecision, VibeProfile } from '@/types';
import { useVibesStore, MAX_PARTNER_CHANGES } from '@/stores/vibes.store';
import * as rs from '@/lib/responsive';

const CARD_W = SCREEN_WIDTH - SCREEN_PADDING * 2;
const CARD_H = 460;
const SWIPE_THRESHOLD = SCREEN_WIDTH * 0.28;

function formatUnlock(iso?: string): string {
  if (!iso) return 'soon';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'soon';
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

// A short AI-style read of who this person is, built from their vibe traits.
function aiPersona(p: VibeProfile): string {
  const first = p.name.split(' ')[0];
  const tags = p.personalityTags.map((t) => t.toLowerCase());
  const tagPhrase =
    tags.length > 1
      ? `${tags.slice(0, -1).join(', ')} & ${tags[tags.length - 1]}`
      : tags[0] ?? 'easy-going';
  return `${first} reads as ${tagPhrase}. ${p.bio}.`;
}

function ProfileCard({ profile }: { profile: VibeProfile }) {
  return (
    <ShimmerBorder
      borderRadius={RADIUS.card}
      innerColor="#1C1C1E"
      style={styles.card}
      innerStyle={styles.cardInner}
    >
      <Image source={{ uri: profile.avatar }} style={styles.photo} />
      <View style={styles.cardInfo}>
        <View style={styles.nameRow}>
          <Text style={styles.name} numberOfLines={1}>{profile.name}</Text>
          {profile.isVerified && (
            <View style={styles.verifiedDot}>
              <IconCheck size={rs.ms(10)} color={COLORS.white} />
            </View>
          )}
        </View>

        {/* AI score */}
        <View style={styles.aiScorePill}>
          <Text style={styles.aiScoreText}>✦ {profile.matchScore}% AI vibe match</Text>
        </View>

        {/* AI persona description */}
        <Text style={styles.persona}>{aiPersona(profile)}</Text>

        {/* What they vibe to */}
        <Text style={styles.vibeLabel}>What they vibe to</Text>
        <View style={styles.chips}>
          {profile.interests.map((it) => (
            <View key={it} style={styles.chip}>
              <Text style={styles.chipText}>{it}</Text>
            </View>
          ))}
        </View>
      </View>
    </ShimmerBorder>
  );
}

export default function VibePartnerScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ eventId?: string; title?: string; poster?: string }>();
  const eventId = params.eventId ?? '';
  const title = params.title ?? 'Your Event';

  const swipe = useVibesStore((s) => s.swipe);
  const changePartner = useVibesStore((s) => s.changePartner);
  const partnerChangesLeft = useVibesStore((s) => s.partnerChangesLeft);
  const setAttendance = useVibesStore((s) => s.setAttendance);
  const attendance = useVibesStore((s) => s.selections[eventId]?.attendance);
  const loadCandidates = useVibesStore((s) => s.loadCandidates);

  // Real partner candidates (other attendees who opted in), loaded from backend.
  const candidates = useVibesStore((s) => s.candidates[eventId] ?? []);
  useEffect(() => {
    if (eventId) loadCandidates(eventId).catch(() => {});
  }, [eventId, loadCandidates]);

  const changesLeft = partnerChangesLeft(eventId);

  const [index, setIndex] = useState(0);
  const [matches, setMatches] = useState<PartnerMatch[]>([]);
  const [justMatched, setJustMatched] = useState<VibeProfile | null>(null);

  const x = useSharedValue(0);
  const y = useSharedValue(0);

  const current = candidates[index] ?? null;
  const next = candidates[index + 1] ?? null;
  // Chat opens 72h before the event; for a confirmed match we know the exact time.
  const unlocked = matches.length > 0 && Date.now() >= new Date(matches[0].chatActivatesAt).getTime();

  // The single code path both the gesture and the buttons use.
  const onSwiped = useCallback(
    async (decision: SwipeDecision) => {
      const profile = candidates[index];
      x.value = 0;
      y.value = 0;
      setIndex((i) => i + 1);
      if (!profile) return;
      try {
        const match = await swipe(eventId, profile, decision);
        if (match) {
          haptics.success();
          setMatches((m) => (m.some((mm) => mm.id === match.id) ? m : [...m, match]));
          setJustMatched(match.profile);
        } else {
          haptics.tap();
        }
      } catch {
        haptics.tap();
      }
    },
    [candidates, index, eventId, swipe, x, y],
  );

  // Fling the top card off-screen, then advance. Used by drag-release AND buttons.
  const fling = useCallback(
    (decision: SwipeDecision) => {
      const dest = decision === 'accept' ? SCREEN_WIDTH * 1.4 : -SCREEN_WIDTH * 1.4;
      x.value = withTiming(dest, { duration: 220 }, (finished) => {
        if (finished) runOnJS(onSwiped)(decision);
      });
    },
    [onSwiped, x],
  );

  const pan = Gesture.Pan()
    .onUpdate((e) => {
      x.value = e.translationX;
      y.value = e.translationY;
    })
    .onEnd((e) => {
      if (e.translationX > SWIPE_THRESHOLD) {
        x.value = withTiming(SCREEN_WIDTH * 1.4, { duration: 200 }, (f) => {
          if (f) runOnJS(onSwiped)('accept');
        });
      } else if (e.translationX < -SWIPE_THRESHOLD) {
        x.value = withTiming(-SCREEN_WIDTH * 1.4, { duration: 200 }, (f) => {
          if (f) runOnJS(onSwiped)('reject');
        });
      } else {
        x.value = withSpring(0);
        y.value = withSpring(0);
      }
    });

  const cardStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.value },
      { translateY: y.value },
      { rotate: `${interpolate(x.value, [-CARD_W, CARD_W], [-10, 10], Extrapolation.CLAMP)}deg` },
    ],
  }));
  const likeStyle = useAnimatedStyle(() => ({
    opacity: interpolate(x.value, [0, SWIPE_THRESHOLD], [0, 1], Extrapolation.CLAMP),
  }));
  const nopeStyle = useAnimatedStyle(() => ({
    opacity: interpolate(x.value, [-SWIPE_THRESHOLD, 0], [1, 0], Extrapolation.CLAMP),
  }));

  const openChat = (match: PartnerMatch) => {
    // Always opens — the chat screen shows its own countdown in place of the
    // composer while the 72h lock is still on. See (tabs)/vibes/index.tsx.
    haptics.tap();
    router.push(
      `/vibes/chat?title=${encodeURIComponent(match.profile.name)}&subtitle=${encodeURIComponent('Partner · ' + title)}&avatar=${encodeURIComponent(match.profile.avatar)}&dm=1&eventId=${encodeURIComponent(eventId)}&roomType=partner&roomId=${encodeURIComponent(match.id)}&activatesAt=${encodeURIComponent(match.chatActivatesAt)}` as any,
    );
  };

  // Re-roll the deck into a fresh set of candidates (capped at 3 changes).
  const handleChangePartner = async () => {
    if (changesLeft <= 0) {
      haptics.warning();
      return;
    }
    haptics.tap();
    await changePartner(eventId);
    setIndex(0);
    setMatches([]);
    setJustMatched(null);
  };

  const confirmAttendance = (going: boolean) => {
    if (going) haptics.success();
    else haptics.warning();
    setAttendance(eventId, going ? 'going' : 'not-going');
    router.replace('/(tabs)/bookings');
  };

  // Going / not-going confirmation — shown on the summary so the user always
  // confirms whether they'll actually attend.
  const AttendanceConfirm = () => (
    <View style={styles.attendanceWrap}>
      <Text style={styles.attendanceTitle}>Are you going to {title}?</Text>
      <View style={styles.attendanceRow}>
        <Pressable
          style={[styles.attendanceBtn, attendance === 'not-going' && styles.attendanceBtnNo]}
          onPress={() => confirmAttendance(false)}
          accessibilityRole="button"
          accessibilityLabel="Not going"
        >
          <IconClose size={rs.ms(18)} color={attendance === 'not-going' ? COLORS.white : COLORS.textSecondary} />
          <Text
            style={[styles.attendanceBtnText, attendance === 'not-going' && { color: COLORS.white }]}
          >
            Can&apos;t make it
          </Text>
        </Pressable>
        <Pressable
          style={[styles.attendanceBtn, styles.attendanceBtnYesBase, attendance !== 'not-going' && styles.attendanceBtnYes]}
          onPress={() => confirmAttendance(true)}
          accessibilityRole="button"
          accessibilityLabel="I'm going"
        >
          <IconCheck size={rs.ms(18)} color={COLORS.white} />
          <Text style={[styles.attendanceBtnText, { color: COLORS.white }]}>I&apos;m going</Text>
        </Pressable>
      </View>
    </View>
  );

  // ── Deck exhausted, no matches → compact "No match found" modal card ──
  if (!current && matches.length === 0) {
    return (
      <SafeAreaWrapper>
        <ScreenHeader title="Your matches" showBack onBack={() => router.replace('/(tabs)/bookings')} />
        <View style={styles.noMatchWrap}>
          <ShimmerBorder
            borderRadius={RADIUS.card}
            borderWidth={1.5}
            innerColor={COLORS.glassCard}
            colors={HOLO_SHIMMER}
            spinDuration={4800}
            style={styles.matchShimmer}
          >
            <View style={styles.matchCard}>
              <View style={styles.summaryIcon}>
                <IconHeart size={rs.ms(40)} color={COLORS.neonPink} />
              </View>
              <Text style={styles.matchTitle}>No match found</Text>
              <Text style={styles.matchBigSub}>
                Nobody you swiped on has matched back yet for {title}. New people join
                every day — check back soon.
              </Text>

              <View style={styles.noMatchCta}>
                <Pressable
                  style={[styles.changeBtn, changesLeft <= 0 && styles.changeBtnDisabled]}
                  onPress={handleChangePartner}
                  disabled={changesLeft <= 0}
                  accessibilityRole="button"
                  accessibilityLabel="Find a new partner"
                >
                  <IconRefund size={rs.ms(18)} color={changesLeft <= 0 ? COLORS.mutedText : COLORS.textPrimary} />
                  <Text style={[styles.changeBtnText, changesLeft <= 0 && { color: COLORS.mutedText }]}>
                    {changesLeft > 0 ? 'Find a new partner' : 'No changes left'}
                  </Text>
                </Pressable>
                <Text style={styles.changeNote}>
                  {changesLeft} of {MAX_PARTNER_CHANGES} partner changes left
                </Text>
                <AttendanceConfirm />
              </View>
            </View>
          </ShimmerBorder>
        </View>
      </SafeAreaWrapper>
    );
  }

  // ── Deck exhausted → summary ──
  if (!current) {
    return (
      <SafeAreaWrapper>
        <ScreenHeader title="Your matches" showBack onBack={() => router.replace('/(tabs)/bookings')} />
        <Animated.View entering={FadeIn.duration(400)} style={styles.summary}>
          <View style={styles.summaryIcon}>
            <IconHeart size={rs.ms(40)} color={COLORS.neonPink} />
          </View>
          {matches.length === 0 ? (
            <>
              <Text style={styles.summaryTitle}>No matches yet</Text>
              <Text style={styles.summarySub}>
                Nobody you swiped on has matched back yet for {title}. New people join every day —
                check back soon.
              </Text>
            </>
          ) : (
            <>
              <Text style={styles.summaryTitle}>It's a match! ✦</Text>
              <Text style={styles.summarySub}>
                You matched with {matches.length} {matches.length === 1 ? 'person' : 'people'} for{' '}
                {title}.
              </Text>

              <View style={styles.matchList}>
                {matches.map((m) => (
                  <View key={m.id} style={styles.matchRow}>
                    <Image source={{ uri: m.profile.avatar }} style={styles.matchAvatar} />
                    <View style={styles.matchInfo}>
                      <Text style={styles.matchName}>{m.profile.name}</Text>
                      <Text style={styles.matchMeta}>{m.profile.matchScore}% vibe match</Text>
                    </View>
                    <Pressable
                      style={[styles.chatBtn, !unlocked && styles.chatBtnLocked]}
                      onPress={() => openChat(m)}
                      accessibilityRole="button"
                      accessibilityLabel={unlocked ? `Chat with ${m.profile.name}` : 'Chat locked'}
                    >
                      {unlocked ? (
                        <IconChat size={rs.ms(18)} color={COLORS.neonPink} />
                      ) : (
                        <IconLock size={rs.ms(16)} color={COLORS.mutedText} />
                      )}
                    </Pressable>
                  </View>
                ))}
              </View>

              {!unlocked && (
                <View style={styles.lockNote}>
                  <IconLock size={rs.ms(13)} color={COLORS.mutedText} />
                  <Text style={styles.lockNoteText}>
                    Chat unlocks {formatUnlock(matches[0]?.chatActivatesAt)} — 72h before the event.
                  </Text>
                </View>
              )}
            </>
          )}

          <View style={styles.summaryCta}>
            {/* Re-roll into a fresh set of people (max 3 changes) */}
            <Pressable
              style={[styles.changeBtn, changesLeft <= 0 && styles.changeBtnDisabled]}
              onPress={handleChangePartner}
              disabled={changesLeft <= 0}
              accessibilityRole="button"
              accessibilityLabel="Find a new partner"
            >
              <IconRefund size={rs.ms(18)} color={changesLeft <= 0 ? COLORS.mutedText : COLORS.textPrimary} />
              <Text style={[styles.changeBtnText, changesLeft <= 0 && { color: COLORS.mutedText }]}>
                {changesLeft > 0 ? 'Find a new partner' : 'No changes left'}
              </Text>
            </Pressable>
            <Text style={styles.changeNote}>
              {changesLeft} of {MAX_PARTNER_CHANGES} partner changes left
            </Text>

            <AttendanceConfirm />
          </View>
        </Animated.View>
      </SafeAreaWrapper>
    );
  }

  return (
    <SafeAreaWrapper>
      <ScreenHeader title="Find your partner" showBack onBack={() => router.back()} />

      <View style={styles.container}>
        <Text style={styles.headerSub}>{title}</Text>
        <View style={styles.dotsRow}>
          {candidates.map((c, i) => (
            <View key={c.id} style={[styles.dot, i === index && styles.dotActive]} />
          ))}
        </View>

        {/* Deck */}
        <View style={styles.deck}>
          {next && (
            <View style={styles.behindCard} pointerEvents="none">
              <ProfileCard profile={next} />
            </View>
          )}

          <GestureDetector gesture={pan}>
            <Animated.View style={[styles.topCard, cardStyle]}>
              <ProfileCard profile={current} />
              <Animated.View style={[styles.stamp, styles.likeStamp, likeStyle]}>
                <Text style={[styles.stampText, { color: COLORS.success }]}>LIKE</Text>
              </Animated.View>
              <Animated.View style={[styles.stamp, styles.nopeStamp, nopeStyle]}>
                <Text style={[styles.stampText, { color: COLORS.danger }]}>NOPE</Text>
              </Animated.View>
            </Animated.View>
          </GestureDetector>
        </View>

        {/* Action buttons — same code path as a swipe */}
        <View style={styles.actionRow}>
          <Pressable
            onPress={() => fling('reject')}
            accessibilityRole="button"
            accessibilityLabel="Pass"
          >
            <ShimmerBorder
              borderRadius={32}
              borderWidth={2}
              innerColor={COLORS.deepSurface}
              spinDuration={4800}
              style={styles.actionBtn}
              innerStyle={styles.actionBtnInner}
            >
              <IconClose size={rs.ms(28)} color={COLORS.white} />
            </ShimmerBorder>
          </Pressable>
          <Pressable
            onPress={() => fling('accept')}
            accessibilityRole="button"
            accessibilityLabel="Vibe"
          >
            <ShimmerBorder
              borderRadius={32}
              borderWidth={2}
              innerColor={COLORS.deepSurface}
              colors={HOLO_SHIMMER}
              spinDuration={4800}
              style={styles.actionBtn}
              innerStyle={styles.actionBtnInner}
            >
              <IconHeart size={rs.ms(28)} color={COLORS.white} />
            </ShimmerBorder>
          </Pressable>
        </View>

        <Text style={styles.hint}>Swipe right to vibe · left to pass</Text>
      </View>

      {/* Match overlay */}
      {justMatched && (
        <Animated.View entering={FadeIn.duration(220)} style={styles.matchOverlay}>
          <Animated.View entering={FadeInDown.duration(320)} style={styles.matchCardWrap}>
            <ShimmerBorder
              borderRadius={RADIUS.card}
              borderWidth={1.5}
              innerColor={COLORS.glassCard}
              colors={HOLO_SHIMMER}
              spinDuration={4800}
              style={styles.matchShimmer}
            >
              <View style={styles.matchCard}>
                <Text style={styles.matchTitle}>It's a match! ✦</Text>
                <Image source={{ uri: justMatched.avatar }} style={styles.matchBigAvatar} />
                <Text style={styles.matchBigName}>You & {justMatched.name} both said yes</Text>
                <Text style={styles.matchBigSub}>Your chat opens 72h before the event.</Text>
                <View style={styles.matchActions}>
                  <Pressable
                    onPress={() => {
                      haptics.tap();
                      setJustMatched(null);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="Keep swiping"
                    hitSlop={8}
                  >
                    <Text style={styles.keepSwipingText}>Keep swiping</Text>
                  </Pressable>
                </View>
              </View>
            </ShimmerBorder>
          </Animated.View>
        </Animated.View>
      )}
    </SafeAreaWrapper>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: SCREEN_PADDING,
  },
  headerSub: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    marginTop: SPACING.sm,
    marginBottom: SPACING.lg,
  },
  dot: {
    width: rs.ms(7),
    height: rs.ms(7),
    borderRadius: rs.ms(4),
    backgroundColor: 'rgba(255,255,255,0.3)',
  },
  dotActive: {
    backgroundColor: COLORS.neonPink,
    width: rs.ms(18),
  },
  deck: {
    height: CARD_H + 24,
    width: '100%',
  },
  behindCard: {
    ...StyleSheet.absoluteFillObject,
    transform: [{ scale: 0.95 }, { translateY: 12 }],
    opacity: 0.6,
  },
  topCard: {
    ...StyleSheet.absoluteFillObject,
  },
  stamp: {
    position: 'absolute',
    top: rs.ms(24),
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: SPACING.sm,
    borderWidth: 3,
  },
  likeStamp: {
    left: rs.ms(20),
    borderColor: COLORS.success,
    transform: [{ rotate: '-12deg' }],
  },
  nopeStamp: {
    right: rs.ms(20),
    borderColor: COLORS.danger,
    transform: [{ rotate: '12deg' }],
  },
  stampText: {
    fontSize: rs.fs(24),
    fontWeight: '900',
    letterSpacing: 1,
  },

  // Card — shimmer-bordered, ticket-gray inner
  card: {
    width: CARD_W,
    height: CARD_H,
  },
  cardInner: {
    flex: 1,
    overflow: 'hidden',
  },
  photo: {
    width: '100%',
    height: rs.ms(240),
    backgroundColor: COLORS.glassCard,
  },
  cardInfo: {
    padding: SPACING.lg,
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  name: {
    ...TYPOGRAPHY.title,
    fontWeight: '700',
    color: COLORS.textPrimary,
    flexShrink: 1,
  },
  verifiedDot: {
    width: rs.ms(18),
    height: rs.ms(18),
    borderRadius: rs.ms(9),
    backgroundColor: COLORS.electricBlue,
    justifyContent: 'center',
    alignItems: 'center',
  },
  aiScorePill: {
    alignSelf: 'flex-start',
    marginTop: SPACING.sm,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs + 1,
    borderRadius: RADIUS.full,
    backgroundColor: `${COLORS.neonPink}1A`,
  },
  aiScoreText: {
    ...TYPOGRAPHY.label,
    color: COLORS.neonPink,
    fontWeight: '700',
  },
  persona: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
    lineHeight: rs.fs(22),
    marginTop: SPACING.md,
  },
  vibeLabel: {
    ...TYPOGRAPHY.label,
    color: COLORS.mutedText,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: SPACING.lg,
    marginBottom: SPACING.sm,
  },
  chips: {
    flexDirection: 'row',
    gap: SPACING.sm,
    flexWrap: 'wrap',
  },
  chip: {
    backgroundColor: COLORS.appBlack,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs + 2,
    borderRadius: RADIUS.chip,
  },
  chipText: {
    ...TYPOGRAPHY.label,
    color: COLORS.textSecondary,
  },

  // Actions
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: SPACING.xxl,
    marginTop: SPACING.lg,
  },
  actionBtn: {
    width: rs.ms(64),
    height: rs.ms(64),
    borderRadius: rs.ms(32),
  },
  actionBtnInner: {
    width: rs.ms(60),
    height: rs.ms(60),
    alignItems: 'center',
    justifyContent: 'center',
  },
  rejectBtn: {
    borderColor: COLORS.stroke,
    backgroundColor: COLORS.glassCard,
  },
  acceptBtn: {
    borderColor: COLORS.neonPink,
    backgroundColor: `${COLORS.neonPink}1A`,
  },
  hint: {
    ...TYPOGRAPHY.caption,
    color: COLORS.mutedText,
    textAlign: 'center',
    marginTop: SPACING.lg,
  },

  // Match overlay
  matchOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.88)',
    justifyContent: 'center',
    paddingHorizontal: SCREEN_PADDING,
  },
  matchCardWrap: {
    width: '100%',
  },
  matchGlass: {
    borderWidth: 1.5,
    borderColor: COLORS.neonPink,
  },
  matchShimmer: {
    width: '100%',
  },
  // Compact, centered "No match found" card (modal-style, not a full screen).
  noMatchWrap: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: SCREEN_PADDING,
  },
  noMatchCta: {
    width: '100%',
    marginTop: SPACING.xl,
    alignItems: 'center',
    gap: SPACING.sm,
  },
  matchCard: {
    alignItems: 'center',
    padding: SPACING.xl,
  },
  matchTitle: {
    ...TYPOGRAPHY.title,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: SPACING.lg,
  },
  keepSwipingText: {
    ...TYPOGRAPHY.body,
    fontWeight: '600',
    color: '#FFFFFF',
    textDecorationLine: 'underline',
    textAlign: 'center',
  },
  matchBigAvatar: {
    width: rs.ms(120),
    height: rs.ms(120),
    borderRadius: rs.ms(60),
    marginBottom: SPACING.lg,
  },
  matchBigName: {
    ...TYPOGRAPHY.body,
    fontWeight: '600',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  matchBigSub: {
    ...TYPOGRAPHY.caption,
    color: COLORS.mutedText,
    textAlign: 'center',
    marginTop: SPACING.xs,
  },
  matchActions: {
    width: '100%',
    marginTop: SPACING.xl,
  },

  // Summary
  summary: {
    flex: 1,
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: SPACING.xl,
    alignItems: 'center',
  },
  summaryIcon: {
    width: rs.ms(80),
    height: rs.ms(80),
    borderRadius: rs.ms(40),
    backgroundColor: `${COLORS.neonPink}1A`,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.lg,
  },
  summaryTitle: {
    ...TYPOGRAPHY.title,
    fontWeight: '700',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  summarySub: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: SPACING.sm,
    maxWidth: '90%',
  },
  matchList: {
    width: '100%',
    marginTop: SPACING.xl,
    gap: SPACING.sm,
  },
  matchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    padding: SPACING.md,
    borderRadius: RADIUS.card,
    backgroundColor: COLORS.glassCard,
    borderWidth: 1,
    borderColor: COLORS.stroke,
  },
  matchAvatar: {
    width: rs.ms(48),
    height: rs.ms(48),
    borderRadius: rs.ms(24),
    backgroundColor: COLORS.stroke,
  },
  matchInfo: {
    flex: 1,
  },
  matchName: {
    ...TYPOGRAPHY.bodySmall,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  matchMeta: {
    ...TYPOGRAPHY.caption,
    color: COLORS.mutedText,
    marginTop: rs.ms(1),
  },
  chatBtn: {
    width: rs.ms(44),
    height: rs.ms(44),
    borderRadius: rs.ms(22),
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: `${COLORS.neonPink}1A`,
  },
  chatBtnLocked: {
    backgroundColor: COLORS.glassCard,
    borderWidth: 1,
    borderColor: COLORS.stroke,
  },
  lockNote: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginTop: SPACING.lg,
    paddingHorizontal: SPACING.xs,
  },
  lockNoteText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.mutedText,
    flex: 1,
  },
  summaryCta: {
    width: '100%',
    marginTop: 'auto',
    paddingBottom: SPACING.xxxl + SPACING.lg,
    alignItems: 'center',
  },

  // Re-roll (change partner)
  changeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.md,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: COLORS.stroke,
    backgroundColor: COLORS.glassCard,
  },
  changeBtnDisabled: {
    opacity: 0.6,
  },
  changeBtnText: {
    ...TYPOGRAPHY.bodySmall,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  changeNote: {
    ...TYPOGRAPHY.caption,
    color: COLORS.mutedText,
    marginTop: SPACING.sm,
  },

  // Going / not-going confirmation
  attendanceWrap: {
    width: '100%',
    marginTop: SPACING.xl,
  },
  attendanceTitle: {
    ...TYPOGRAPHY.bodySmall,
    fontWeight: '600',
    color: COLORS.textPrimary,
    textAlign: 'center',
    marginBottom: SPACING.md,
  },
  attendanceRow: {
    flexDirection: 'row',
    gap: SPACING.md,
  },
  attendanceBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    paddingVertical: SPACING.md,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: COLORS.stroke,
    backgroundColor: COLORS.glassCard,
  },
  attendanceBtnYesBase: {
    borderColor: COLORS.neonPink,
  },
  attendanceBtnYes: {
    backgroundColor: COLORS.neonPink,
  },
  attendanceBtnNo: {
    backgroundColor: COLORS.danger,
    borderColor: COLORS.danger,
  },
  attendanceBtnText: {
    ...TYPOGRAPHY.bodySmall,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
});
