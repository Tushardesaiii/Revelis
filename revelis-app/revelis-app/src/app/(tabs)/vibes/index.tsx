import React, { useEffect, useState, useCallback } from 'react';
import { View, Image, ScrollView, Pressable, StyleSheet, Dimensions } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { useRouter, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInDown } from 'react-native-reanimated';
import * as haptics from '@/lib/haptics';
import { COLORS, TYPOGRAPHY, FONTS, SPACING, RADIUS } from '@/constants/theme';
import { SCREEN_PADDING, tabBarSpace } from '@/constants/layout';
import { GlassCard, GradientButton, EmptyState, BottomSheet, GlassBackButton } from '@/components/ui';
import { ChatListSkeleton } from '@/components/skeletons';
import { useDelayedLoading } from '@/hooks/useDelayedLoading';
import {
  IconChat,
  IconCheck,
  IconClock,
} from '@/components/icons';
import { useVibesStore } from '@/stores/vibes.store';
import { useVibesProfileStore } from '@/stores/vibesProfile.store';
import { useAuthStore } from '@/stores/auth.store';
import { useTabBarStore } from '@/stores/tabbar.store';
import { useTabBarScroll } from '@/hooks/useTabBarScroll';
import { CURRENT_USER_ID } from '@/services/mock/data';
import { VIBES_TERMS } from '@/constants/vibes';
import * as rs from '@/lib/responsive';

// Fixed terms area sized to the device so the sheet comes up a bit higher while
// the "Agree & Continue" button always stays above the fold.
const TERMS_SCROLL_H = Math.round(Dimensions.get('window').height * 0.28);

export default function VibesScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const onTabScroll = useTabBarScroll();
  const { user } = useAuthStore();
  // Select stable map/array references; deriving an array inside the selector
  // would return a new reference each render and loop forever.
  const selectionsMap = useVibesStore((s) => s.selections);
  const allMatches = useVibesStore((s) => s.matches);
  const groupsMap = useVibesStore((s) => s.groups);
  const loadMatches = useVibesStore((s) => s.loadMatches);
  const loadGroups = useVibesStore((s) => s.loadGroups);

  // Tracks the very first matches+groups fetch so we can show a skeleton (not the
  // "No chats yet" empty state) before we actually know whether the user has chats.
  const [firstLoadDone, setFirstLoadDone] = useState(false);

  // Pull the user's real matches + joined groups whenever the tab gains focus.
  useFocusEffect(
    useCallback(() => {
      Promise.all([loadMatches().catch(() => {}), loadGroups().catch(() => {})]).finally(
        () => setFirstLoadDone(true),
      );
    }, [loadMatches, loadGroups]),
  );

  const userId = user?.id ?? CURRENT_USER_ID;

  // Partner chats: one row per confirmed 1:1 match.
  const partnerChats = allMatches;
  // Group chats: one row per joined group.
  const groupChats = Object.values(groupsMap);

  // Per-event title — sourced from the stored selection, which is backfilled
  // from the real backend matches/groups (each carries an eventTitle).
  const titleFor = (eventId: string) =>
    selectionsMap[eventId]?.eventTitle || 'Event';

  // Re-render every minute so the countdown timers stay live.
  const [nowMs, setNowMs] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 60 * 1000);
    return () => clearInterval(id);
  }, []);

  // Chat unlocks 72h before the event; from that we also know if the event
  // itself has already happened (start = activation + 72h).
  const chatState = (chatActivatesAt: string) => {
    const activatesMs = new Date(chatActivatesAt).getTime();
    const eventStartMs = activatesMs + 72 * 3600 * 1000;
    return {
      unlocked: nowMs >= activatesMs,
      finished: nowMs >= eventStartMs,
      msLeft: activatesMs - nowMs,
    };
  };

  // "2d 4h left" → "4h 12m left" → "8m left" as the unlock approaches.
  const formatTimeLeft = (ms: number) => {
    const mins = Math.max(0, Math.floor(ms / 60000));
    const d = Math.floor(mins / 1440);
    const h = Math.floor((mins % 1440) / 60);
    const m = mins % 60;
    if (d > 0) return `${d}d ${h}h left`;
    if (h > 0) return `${h}h ${m}m left`;
    return `${Math.max(1, m)}m left`;
  };

  const rowMeta = (
    eventId: string,
    state: { unlocked: boolean; finished: boolean },
  ) => {
    const title = titleFor(eventId);
    if (state.finished) return `Ended · ${title}`;
    if (state.unlocked) return `Chat active · ${title}`;
    return `Unlocks 72h before · ${title}`;
  };

  // Terms & Conditions for Vibes. Shown on entering the tab the first time only;
  // once the user agrees it's persisted (AsyncStorage) and never shown again,
  // even across restarts. Dismissing sends them back home.
  const termsAccepted = useVibesProfileStore((s) => s.termsAccepted);
  const setTermsAccepted = useVibesProfileStore((s) => s.setTermsAccepted);
  const hasHydrated = useVibesProfileStore((s) => s.hasHydrated);
  const serverChecked = useVibesProfileStore((s) => s.serverChecked);
  const syncFromServer = useVibesProfileStore((s) => s.syncFromServer);
  const [termsVisible, setTermsVisible] = useState(false);
  const onboarded = useVibesProfileStore((s) => s.onboarded);
  const setTabBarHidden = useTabBarStore((s) => s.setHidden);

  // Reconcile with the account's server-side profile once per app session. This
  // is what makes the agreement once-per-account rather than once-per-install:
  // a user who agreed on an old device (or before a reinstall) is recognised
  // here and never sees the sheet again.
  useEffect(() => {
    if (hasHydrated && !serverChecked) void syncFromServer();
  }, [hasHydrated, serverChecked, syncFromServer]);

  useFocusEffect(
    useCallback(() => {
      // Only decide once BOTH the local cache and the server have been consulted
      // — otherwise we'd flash the sheet at someone who has already agreed.
      if (hasHydrated && serverChecked && !termsAccepted) setTermsVisible(true);
    }, [hasHydrated, serverChecked, termsAccepted]),
  );

  // Hide the floating tab bar while the terms sheet is up so the sheet
  // (and its backdrop) sit on top of it.
  useEffect(() => {
    setTabBarHidden(termsVisible);
    return () => setTabBarHidden(false);
  }, [termsVisible]);

  const acceptTerms = () => {
    setTermsAccepted();
    setTermsVisible(false);
    // The user is already phone-verified at login — no extra OTP here. Straight
    // into the one-time vibe onboarding wizard if they haven't done it yet.
    if (!onboarded) {
      router.push('/vibes/onboarding' as any);
    }
  };

  const dismissTerms = () => {
    setTermsVisible(false);
    router.replace('/(tabs)/home');
  };

  const openVibeChat = (opts: {
    eventId: string;
    title: string;
    subtitle: string;
    finished: boolean;
    activatesAt: string;
    avatar?: string;
    dm?: boolean;
    roomType: 'partner' | 'group';
    roomId: string;
  }) => {
    // A locked room still opens — you can read the thread and see who you
    // matched with; it's only sending that waits for the 72h unlock (which the
    // backend enforces too). A tap that silently does nothing reads as broken.
    haptics.tap();
    const q =
      `?title=${encodeURIComponent(opts.title)}&subtitle=${encodeURIComponent(opts.subtitle)}` +
      `&eventId=${encodeURIComponent(opts.eventId)}` +
      `&roomType=${opts.roomType}&roomId=${encodeURIComponent(opts.roomId)}` +
      // A finished event can't be re-rolled, so tell the detail screen.
      `&canFind=${opts.finished ? '0' : '1'}` +
      `&activatesAt=${encodeURIComponent(opts.activatesAt)}` +
      (opts.avatar ? `&avatar=${encodeURIComponent(opts.avatar)}` : '') +
      (opts.dm ? '&dm=1' : '');
    router.push(`/vibes/chat${q}` as any);
  };

  // Small pill showing the user's confirmed attendance for an event, if set.
  const AttendanceBadge = ({ eventId }: { eventId: string }) => {
    const status = selectionsMap[eventId]?.attendance;
    if (!status) return null;
    const going = status === 'going';
    return (
      <View style={[styles.goingBadge, going ? styles.goingBadgeYes : styles.goingBadgeNo]}>
        <Text style={[styles.goingBadgeText, { color: going ? COLORS.success : COLORS.danger }]}>
          {going ? 'Going' : 'Not going'}
        </Text>
      </View>
    );
  };

  const hasChats = partnerChats.length > 0 || groupChats.length > 0;
  // Skeleton only until the first fetch settles and only when we have nothing
  // cached yet; the delayed gate skips it for fast/cached loads.
  const showSkeleton = useDelayedLoading(!firstLoadDone && !hasChats);

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {/* Immersive Stack Header (same as My Tickets) */}
      <View style={styles.header}>
        <GlassBackButton onPress={() => router.replace('/(tabs)/home')} />
        <View style={styles.headerInfo}>
          <Text style={styles.headerTitle}>Vibes</Text>
        </View>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        bounces={false}
        onScroll={onTabScroll}
        scrollEventThrottle={16}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: tabBarSpace(insets.bottom, 40) },
        ]}
      >
        {showSkeleton ? (
          <ChatListSkeleton rows={3} />
        ) : !hasChats ? (
          <Animated.View entering={FadeInDown.delay(100).duration(400)}>
            <GlassCard hasBorder={false} borderRadius={RADIUS.card}>
              <View style={styles.emptyCard}>
                <EmptyState
                  icon={<IconChat size={rs.ms(48)} color={COLORS.mutedText} />}
                  title="No chats yet"
                  subtitle="Match with a partner or join a group from your booked events to start chatting."
                  actionLabel="Find events"
                  onAction={() => {
                    haptics.tap();
                    router.push('/(tabs)/home');
                  }}
                />
              </View>
            </GlassCard>
          </Animated.View>
        ) : (
          <>
            {/* Partner chats */}
            {partnerChats.length > 0 && (
              <Animated.View entering={FadeInDown.delay(100).duration(400)}>
                <Text style={styles.sectionTitle}>Partner chats</Text>
                <GlassCard hasBorder={false} borderRadius={RADIUS.card}>
                  {partnerChats.map((m, i) => {
                    const state = chatState(m.chatActivatesAt);
                    return (
                      <Pressable
                        key={m.id}
                        style={[styles.chatRow, i < partnerChats.length - 1 && styles.rowDivider]}
                        onPress={() =>
                          openVibeChat({
                            eventId: m.eventId,
                            title: m.profile.name,
                            subtitle: `Partner · ${titleFor(m.eventId)}`,
                            finished: state.finished,
                            activatesAt: m.chatActivatesAt,
                            avatar: m.profile.avatar,
                            dm: true,
                            roomType: 'partner',
                            roomId: m.id,
                          })
                        }
                        accessibilityRole="button"
                        accessibilityLabel={`Chat with ${m.profile.name}`}
                      >
                        <Image source={{ uri: m.profile.avatar }} style={styles.rowAvatar} />
                        <View style={styles.rowInfo}>
                          <Text style={styles.rowName} numberOfLines={1}>{m.profile.name}</Text>
                          <Text style={styles.rowMeta} numberOfLines={1}>
                            {rowMeta(m.eventId, state)}
                          </Text>
                        </View>
                        <View style={styles.rowTrailing}>
                          <AttendanceBadge eventId={m.eventId} />
                          {!state.unlocked && (
                            <View style={styles.timerChip}>
                              <IconClock size={rs.ms(12)} color={COLORS.textSecondary} />
                              <Text style={styles.timerText}>{formatTimeLeft(state.msLeft)}</Text>
                            </View>
                          )}
                        </View>
                      </Pressable>
                    );
                  })}
                </GlassCard>
              </Animated.View>
            )}

            {/* Group chats */}
            {groupChats.length > 0 && (
              <Animated.View entering={FadeInDown.delay(150).duration(400)}>
                <Text style={styles.sectionTitle}>Group chats</Text>
                <GlassCard hasBorder={false} borderRadius={RADIUS.card}>
                  {groupChats.map((grp, i) => {
                    const state = chatState(grp.chatActivatesAt);
                    const memberLine = `${grp.members.length + 1} members`;
                    return (
                      <Pressable
                        key={grp.id}
                        style={[styles.chatRow, i < groupChats.length - 1 && styles.rowDivider]}
                        onPress={() =>
                          openVibeChat({
                            eventId: grp.eventId,
                            title: grp.name,
                            subtitle: `${memberLine} · ${titleFor(grp.eventId)}`,
                            finished: state.finished,
                            activatesAt: grp.chatActivatesAt,
                            roomType: 'group',
                            roomId: grp.id,
                          })
                        }
                        accessibilityRole="button"
                        accessibilityLabel={`Open ${grp.name} chat`}
                      >
                        <View style={styles.avatarStack}>
                          {grp.members.slice(0, 4).map((mem, idx) => (
                            <Image
                              key={mem.id}
                              source={{ uri: mem.avatar }}
                              style={[styles.stackAvatar, idx > 0 && styles.stackAvatarOverlap]}
                            />
                          ))}
                        </View>
                        <View style={styles.rowInfo}>
                          <Text style={styles.rowName} numberOfLines={1}>{grp.name}</Text>
                          <Text style={styles.rowMeta} numberOfLines={1}>
                            {state.finished
                              ? `Ended · ${memberLine}`
                              : state.unlocked
                                ? `Chat active · ${memberLine}`
                                : `Unlocks 72h before · ${memberLine}`}
                          </Text>
                        </View>
                        <View style={styles.rowTrailing}>
                          <AttendanceBadge eventId={grp.eventId} />
                          {!state.unlocked && (
                            <View style={styles.timerChip}>
                              <IconClock size={rs.ms(12)} color={COLORS.textSecondary} />
                              <Text style={styles.timerText}>{formatTimeLeft(state.msLeft)}</Text>
                            </View>
                          )}
                        </View>
                      </Pressable>
                    );
                  })}
                </GlassCard>
              </Animated.View>
            )}
          </>
        )}
      </ScrollView>

      {/* One-time Vibes Terms & Conditions */}
      <BottomSheet
        isVisible={termsVisible}
        onClose={dismissTerms}
        title="Vibes Terms & Conditions"
        snapPoints={[82]}
      >
        <Text style={styles.consentBody}>
          Match, chat and plan with people going to the same events. By continuing you agree that:
        </Text>
        <ScrollView
          style={[styles.termsScroll, { height: TERMS_SCROLL_H }]}
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          {VIBES_TERMS.map((line) => (
            <View key={line} style={styles.consentItem}>
              <View style={styles.consentDot}>
                <IconCheck size={rs.ms(12)} color={COLORS.neonPink} />
              </View>
              <Text style={styles.termsItemBody}>{line}</Text>
            </View>
          ))}
        </ScrollView>
        <Text style={styles.consentNote}>
          Turn Vibes off anytime in Privacy settings. You only agree once.
        </Text>
        <View style={styles.consentActions}>
          <GradientButton title="Agree & Continue" onPress={acceptTerms} fullWidth size="lg" />
          <Pressable
            onPress={dismissTerms}
            style={styles.consentDecline}
            accessibilityRole="button"
            accessibilityLabel="Not now"
          >
            <Text style={styles.consentDeclineText}>Not now</Text>
          </Pressable>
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
  scrollContent: {
    paddingHorizontal: SCREEN_PADDING,
  },
  // Immersive Header (same as My Tickets)
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SCREEN_PADDING,
    height: rs.ms(64),
    gap: SPACING.md,
    backgroundColor: 'transparent',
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
  sectionTitle: {
    ...TYPOGRAPHY.body,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginTop: SPACING.xl,
    marginBottom: SPACING.md,
  },

  // ── Empty ──
  emptyCard: {
    paddingVertical: SPACING.xxl,
    minHeight: rs.ms(260),
    marginTop: SPACING.xl,
  },

  // ── Chat rows ──
  rowDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.stroke,
  },
  chatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.lg,
  },
  rowInfo: {
    flex: 1,
  },
  rowAvatar: {
    width: rs.ms(44),
    height: rs.ms(44),
    borderRadius: rs.ms(22),
    backgroundColor: COLORS.stroke,
  },
  rowName: {
    ...TYPOGRAPHY.bodySmall,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  rowMeta: {
    ...TYPOGRAPHY.caption,
    color: COLORS.mutedText,
    marginTop: rs.ms(1),
  },
  rowTrailing: {
    alignItems: 'flex-end',
    gap: rs.ms(6),
  },
  goingBadge: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: rs.ms(4),
    borderRadius: RADIUS.full,
    borderWidth: 1,
  },
  goingBadgeYes: {
    backgroundColor: `${COLORS.success}1A`,
    borderColor: `${COLORS.success}55`,
  },
  goingBadgeNo: {
    backgroundColor: `${COLORS.danger}1A`,
    borderColor: `${COLORS.danger}55`,
  },
  goingBadgeText: {
    ...TYPOGRAPHY.label,
    fontWeight: '700',
  },
  timerChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs.ms(4),
    paddingHorizontal: SPACING.sm,
    paddingVertical: rs.ms(6),
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.glassCard,
    borderWidth: 1,
    borderColor: COLORS.stroke,
  },
  timerText: {
    ...TYPOGRAPHY.label,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  avatarStack: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stackAvatar: {
    width: rs.ms(30),
    height: rs.ms(30),
    borderRadius: rs.ms(15),
    backgroundColor: COLORS.stroke,
    borderWidth: 2,
    borderColor: COLORS.appBlack,
  },
  stackAvatarOverlap: {
    marginLeft: rs.ms(-10),
  },

  // ── Consent sheet ──
  consentBody: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
    marginBottom: SPACING.lg,
  },
  // Scrollable terms body so the sheet stays a comfortable half-height while the
  // full agreement remains readable.
  termsScroll: {
    marginBottom: SPACING.lg,
  },
  consentItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    marginBottom: SPACING.lg,
  },
  termsItemBody: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textPrimary,
    flex: 1,
    lineHeight: rs.fs(20),
  },
  consentDot: {
    width: rs.ms(26),
    height: rs.ms(26),
    borderRadius: rs.ms(13),
    backgroundColor: `${COLORS.neonPink}1A`,
    alignItems: 'center',
    justifyContent: 'center',
  },
  consentNote: {
    ...TYPOGRAPHY.caption,
    color: COLORS.mutedText,
    marginBottom: SPACING.lg,
  },
  consentActions: {
    gap: SPACING.sm,
  },
  consentDecline: {
    alignItems: 'center',
    paddingVertical: SPACING.md,
  },
  consentDeclineText: {
    ...TYPOGRAPHY.bodySmall,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
});
