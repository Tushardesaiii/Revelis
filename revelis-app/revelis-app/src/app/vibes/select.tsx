import React, { useEffect, useMemo, useState } from 'react';
import { View, Pressable, StyleSheet, Dimensions, ActivityIndicator, ScrollView } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInDown } from 'react-native-reanimated';
import Svg, { Defs, RadialGradient, Stop, Rect } from 'react-native-svg';
import * as haptics from '@/lib/haptics';
import { COLORS, TYPOGRAPHY, SPACING, RADIUS, FONTS, HOLO_SHIMMER } from '@/constants/theme';
import { SCREEN_PADDING } from '@/constants/layout';
import { GlassCard, GlassBackButton, ShimmerBorder, BottomSheet, GradientButton } from '@/components/ui';
import {
  IconGroup,
  IconHeart,
  IconChevronRight,
  IconLock,
  IconCheck,
} from '@/components/icons';
import { useVibesStore } from '@/stores/vibes.store';
import { useVibesProfileStore } from '@/stores/vibesProfile.store';
import { useAuthStore } from '@/stores/auth.store';
import { ticketService } from '@/services';
import { VIBES_TERMS } from '@/constants/vibes';
import * as rs from '@/lib/responsive';

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window');
const GLOW_H = Math.round(SCREEN_H * 0.66);
// Scrollable height for the one-time agreement sheet's terms list.
const TERMS_SCROLL_H = Math.round(SCREEN_H * 0.28);

// The vibe mode is decided by how many tickets the user bought for this event —
// a single admit looks for one partner, multiple admits (or a couple/duo pass)
// look for a squad. There is no "solo" choice: opening Vibes means opting in.
type ResolvedMode = 'partner' | 'group';

const COUPLE_RE = /couple|duo|for two|for 2|pair|jodi|\b2\s*(pax|person|people|entry)/i;

const MODE_COPY: Record<ResolvedMode, { label: string; desc: string; Icon: React.ComponentType<{ size?: number; color?: string }>; subtitle: string }> = {
  partner: {
    label: 'Find someone to go with',
    desc: 'Match with a vibe-matched partner. Connect when you both say yes.',
    Icon: IconHeart,
    subtitle: "you booked a single pass — let's find someone to go with to",
  },
  group: {
    label: 'Find a Group',
    desc: 'Join a vibe-matched squad for this event and plan together.',
    Icon: IconGroup,
    subtitle: "you booked for a few — let's find your squad for",
  },
};

export default function VibeSelectScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ eventId?: string; title?: string; poster?: string; pass?: string; qty?: string }>();
  const eventId = params.eventId ?? '';
  const title = params.title ?? 'Your Event';
  const poster = params.poster ?? '';
  const pass = params.pass ?? '';

  const setMode = useVibesStore((s) => s.setMode);
  const onboarded = useVibesProfileStore((s) => s.onboarded);
  const termsAccepted = useVibesProfileStore((s) => s.termsAccepted);
  const setTermsAccepted = useVibesProfileStore((s) => s.setTermsAccepted);
  const hasHydrated = useVibesProfileStore((s) => s.hasHydrated);
  const serverChecked = useVibesProfileStore((s) => s.serverChecked);
  const syncFromServer = useVibesProfileStore((s) => s.syncFromServer);
  const { user } = useAuthStore();

  // Same once-per-account reconciliation as the Vibes tab — this screen can be
  // the first Vibes surface a user ever reaches (straight from checkout).
  useEffect(() => {
    if (hasHydrated && !serverChecked) void syncFromServer();
  }, [hasHydrated, serverChecked, syncFromServer]);

  // The resolved vibe mode for this booking. `null` while we count tickets.
  const [resolvedMode, setResolvedMode] = useState<ResolvedMode | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // One-time agreement sheet visibility.
  const [termsVisible, setTermsVisible] = useState(false);

  // Decide partner vs group from the number of tickets bought for this event.
  // A hint can arrive via the `qty` param (fast path); otherwise we count the
  // user's issued tickets. Falls back to the couple/duo name heuristic, then to
  // partner as the safest single-person default.
  useEffect(() => {
    let active = true;

    const resolveFromCount = (admits: number) => {
      const groupMode = admits >= 2 || COUPLE_RE.test(pass);
      return groupMode ? 'group' : 'partner';
    };

    const hintQty = params.qty ? parseInt(params.qty, 10) : NaN;
    if (Number.isFinite(hintQty) && hintQty > 0) {
      setResolvedMode(resolveFromCount(hintQty));
      return;
    }

    (async () => {
      try {
        const tickets = await ticketService.getUserTickets(user?.id ?? '');
        if (!active) return;
        const admits = tickets
          .filter((t) => t.eventId === eventId)
          .reduce((sum, t) => sum + (t.quantity && t.quantity > 0 ? t.quantity : 1), 0);
        setResolvedMode(resolveFromCount(admits || 1));
      } catch {
        if (!active) return;
        // Network hiccup — fall back to the pass-name heuristic.
        setResolvedMode(COUPLE_RE.test(pass) ? 'group' : 'partner');
      }
    })();

    return () => {
      active = false;
    };
  }, [eventId, user?.id, pass, params.qty]);

  const copy = resolvedMode ? MODE_COPY[resolvedMode] : null;

  // Two one-time gates before matching: (1) agree to the Vibes terms, then
  // (2) set up vibe preferences. Evaluated only once BOTH the local cache and
  // the account's server-side profile have been consulted, so a user who already
  // agreed — on this install or any previous one — is never asked twice.
  const needsTerms = hasHydrated && serverChecked && !termsAccepted;
  const needsOnboarding = hasHydrated && serverChecked && !onboarded;

  // Actually kick off matching — assumes both one-time gates are cleared.
  const startMatching = async () => {
    if (busy || !resolvedMode) return;
    setBusy(true);
    setError(null);
    try {
      await setMode({ eventId, eventTitle: title, eventPoster: poster, mode: resolvedMode });
      const q = `?eventId=${encodeURIComponent(eventId)}&title=${encodeURIComponent(title)}&poster=${encodeURIComponent(poster)}`;
      router.push(`/vibes/${resolvedMode}${q}` as any);
    } catch (e: any) {
      const msg = String(e?.message ?? '');
      setError(
        /booking|ticket/i.test(msg)
          ? 'You need a ticket for this event to use Vibes.'
          : msg || 'Something went wrong. Please try again.',
      );
    } finally {
      setBusy(false);
    }
  };

  const proceed = () => {
    if (busy || !resolvedMode) return;
    haptics.tap();
    setError(null);

    // 1) One-time agreement. The sheet's "Agree & Continue" advances the flow.
    if (needsTerms) {
      setTermsVisible(true);
      return;
    }
    // 2) One-time vibe-preferences setup. The wizard pops back here on finish.
    if (needsOnboarding) {
      router.push('/vibes/onboarding' as any);
      return;
    }
    // 3) Both gates cleared → match.
    void startMatching();
  };

  // Agree → close the sheet → straight into the preference checker if it's not
  // done yet; otherwise the user is fully set up and can tap to match.
  const acceptTerms = () => {
    setTermsAccepted();
    setTermsVisible(false);
    if (!onboarded) {
      router.push('/vibes/onboarding' as any);
    }
  };

  const subtitle = useMemo(() => copy?.subtitle ?? 'how do you want to experience', [copy]);

  return (
    <View style={styles.root}>
      {/* Radial light beaming down from the top — same as the welcome screen */}
      <Svg style={styles.glow} width={SCREEN_W} height={GLOW_H} pointerEvents="none">
        <Defs>
          <RadialGradient id="topGlow" cx="50%" cy="-30%" r="115%">
            <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.40" />
            <Stop offset="18%" stopColor="#FF4FA3" stopOpacity="0.36" />
            <Stop offset="45%" stopColor="#A35CFF" stopOpacity="0.16" />
            <Stop offset="72%" stopColor="#4B54FF" stopOpacity="0.05" />
            <Stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width={SCREEN_W} height={GLOW_H} fill="url(#topGlow)" />
      </Svg>

      {/* Top bar — back */}
      <View style={[styles.topBar, { paddingTop: insets.top + SPACING.sm }]}>
        <GlassBackButton onPress={() => router.back()} />
      </View>

      <View
        style={[
          styles.content,
          { paddingTop: insets.top + 92, paddingBottom: insets.bottom + SPACING.lg },
        ]}
      >
        {/* Personalised heading */}
        <Animated.View entering={FadeInDown.duration(450)}>
          <Text style={styles.heading}>
            you're in 🎉{'\n'}
            <Text style={styles.headingAccent}>now, your vibe?</Text>
          </Text>
          <Text style={styles.subtitle}>
            <Text>{subtitle} </Text>
            <Text style={styles.subtitleHl}>{title}</Text>
            <Text>?</Text>
          </Text>
        </Animated.View>

        {/* Single ticket-driven option (partner OR group) */}
        <View style={styles.options}>
          {!copy ? (
            <View style={styles.loadingCard}>
              <ActivityIndicator color={COLORS.neonPink} />
              <Text style={styles.loadingText}>Reading your booking…</Text>
            </View>
          ) : (
            <Animated.View entering={FadeInDown.delay(120).duration(450)}>
              <Pressable
                onPress={proceed}
                disabled={busy}
                style={busy ? styles.optionDim : undefined}
                accessibilityRole="button"
                accessibilityLabel={copy.label}
              >
                <GlassCard hasBorder={false} borderRadius={RADIUS.card} style={styles.optionCard}>
                  <View style={styles.optionRow}>
                    <ShimmerBorder
                      borderRadius={RADIUS.card}
                      borderWidth={2}
                      innerColor={COLORS.deepSurface}
                      colors={HOLO_SHIMMER}
                      spinDuration={4800}
                      style={styles.optionIcon}
                      innerStyle={styles.optionIconInner}
                    >
                      <copy.Icon size={rs.ms(24)} color={COLORS.white} />
                    </ShimmerBorder>
                    <View style={styles.optionInfo}>
                      <Text style={styles.optionLabel}>{copy.label}</Text>
                      <Text style={styles.optionDesc}>{copy.desc}</Text>
                    </View>
                    {busy ? (
                      <ActivityIndicator color={COLORS.mutedText} />
                    ) : (
                      <IconChevronRight size={rs.ms(18)} color={COLORS.mutedText} />
                    )}
                  </View>
                </GlassCard>
              </Pressable>

              {(needsTerms || needsOnboarding) && (
                <Text style={styles.onboardHint}>
                  {needsTerms
                    ? 'First, agree to the Vibes terms and set up your preferences (one-time).'
                    : 'First, a quick one-time setup of your vibe preferences.'}
                </Text>
              )}
            </Animated.View>
          )}
        </View>

        {!!error && (
          <Animated.View entering={FadeInDown.duration(300)} style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </Animated.View>
        )}

        {/* Footnote */}
        <Animated.View entering={FadeInDown.delay(450).duration(450)} style={styles.note}>
          <IconLock size={rs.ms(13)} color={COLORS.mutedText} />
          <Text style={styles.noteText}>
            Chats stay locked until 72 hours before the event. You can change your choice anytime
            from the Vibes tab.
          </Text>
        </Animated.View>
      </View>

      {/* One-time Vibes agreement — shown before the preference checker. */}
      <BottomSheet
        isVisible={termsVisible}
        onClose={() => setTermsVisible(false)}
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
            onPress={() => setTermsVisible(false)}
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
  root: {
    flex: 1,
    backgroundColor: COLORS.appBlack,
  },
  glow: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    paddingHorizontal: SCREEN_PADDING,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  content: {
    flex: 1,
    paddingHorizontal: SCREEN_PADDING,
  },
  heading: {
    fontFamily: FONTS.semiBold,
    fontSize: rs.fs(38),
    color: COLORS.textPrimary,
    lineHeight: rs.fs(46),
  },
  headingAccent: {
    fontFamily: FONTS.semiBold,
    fontSize: rs.fs(38),
    color: COLORS.neonPink,
    lineHeight: rs.fs(46),
  },
  subtitle: {
    fontFamily: FONTS.regular,
    fontSize: rs.fs(17),
    color: COLORS.textSecondary,
    lineHeight: rs.fs(26),
    marginTop: SPACING.md,
    maxWidth: rs.ms(340),
  },
  subtitleHl: {
    fontFamily: FONTS.medium,
    color: COLORS.white,
  },
  options: {
    gap: SPACING.md,
    marginTop: SPACING.xxl,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    padding: SPACING.lg,
  },
  optionCard: {
    // Same gray as the ticket card body, no border.
    backgroundColor: '#1C1C1E',
  },
  optionIcon: {
    width: rs.ms(52),
    height: rs.ms(52),
    borderRadius: RADIUS.card,
  },
  optionIconInner: {
    width: rs.ms(48),
    height: rs.ms(48),
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionInfo: {
    flex: 1,
  },
  optionLabel: {
    ...TYPOGRAPHY.body,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  optionDesc: {
    ...TYPOGRAPHY.caption,
    color: COLORS.mutedText,
    marginTop: rs.ms(3),
  },
  optionDim: {
    opacity: 0.5,
  },
  loadingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    backgroundColor: '#1C1C1E',
    borderRadius: RADIUS.card,
    paddingVertical: SPACING.xl,
    paddingHorizontal: SPACING.lg,
  },
  loadingText: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
  },
  onboardHint: {
    ...TYPOGRAPHY.caption,
    color: COLORS.mutedText,
    marginTop: SPACING.sm,
    paddingHorizontal: SPACING.xs,
  },
  errorBox: {
    marginTop: SPACING.lg,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    borderColor: `${COLORS.danger}55`,
    backgroundColor: `${COLORS.danger}14`,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
  },
  errorText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.danger,
  },
  note: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginTop: 'auto',
    paddingHorizontal: SPACING.xs,
  },
  noteText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.mutedText,
    flex: 1,
    lineHeight: rs.fs(18),
  },

  // ── One-time agreement sheet ──
  consentBody: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
    marginBottom: SPACING.lg,
  },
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
