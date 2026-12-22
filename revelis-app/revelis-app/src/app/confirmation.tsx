import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Pressable, StyleSheet, Dimensions, LayoutChangeEvent, ActivityIndicator, InteractionManager } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInDown, FadeIn, FadeOut } from 'react-native-reanimated';
import { ConfettiCannon } from '@/components/ui';
import { ArrowLeft, Zap, ShieldCheck, AlertTriangle, LifeBuoy, Navigation } from 'lucide-react-native';
import * as haptics from '@/lib/haptics';
import { openInMaps, isMappable } from '@/lib/maps';
import { COLORS, TYPOGRAPHY, FONTS, SPACING, RADIUS } from '@/constants/theme';
import { SCREEN_PADDING } from '@/constants/layout';
import { GradientButton } from '@/components/ui';
import { IconCheck } from '@/components/icons';
import TicketCard, { TicketDisplay, TICKET_CARD_HEIGHT } from '@/components/shared/TicketCard';
import { paymentService, bookingService } from '@/services';
import { PaymentRecoveryService } from '@/lib/payments/recovery.service';
import { consumeCelebration } from '@/lib/celebration';
import { useAuthStore } from '@/stores/auth.store';
import * as rs from '@/lib/responsive';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// Celebration palette for the payment-success confetti burst.
const CONFETTI_COLORS = ['#FF4FA3', '#A35CFF', '#4B54FF', '#32E875', '#FFD166', '#FF7A45', '#37D5D6'];
// Cannon muzzle height. ConfettiCannon's two origin axes do NOT share a
// convention: `x` is measured left-to-right as usual, but each piece is
// anchored `bottom: 0` and translated by `-origin.y`, so `y` is measured UPWARDS
// FROM THE BOTTOM EDGE. So 0 is the bottom of the screen and a small negative
// tucks the muzzle just off it — passing a screen-height value here (the
// intuitive reading) fires the burst off the TOP of the screen instead.
const CANNON_Y = -10;
const TICKET_HEIGHT = TICKET_CARD_HEIGHT;
// How long the burst is given to fall and fade before the cannons are unmounted.
// Comfortably longer than the second cannon's start delay + its fall/fade.
const CONFETTI_LIFETIME_MS = 4500;
// Pieces per cannon. Each piece is two nested Animated.Views, so this number is
// doubled per cannon and doubled again across the pair — the whole lot is
// created in ONE synchronous commit, which is the single biggest hitch risk on
// this screen. 70 reads as a full party-popper burst while keeping that commit
// small enough to land inside a frame on mid-range Android.
const CONFETTI_COUNT = 70;
// Hard ceiling on how long we'll wait for the screen transition to settle before
// firing anyway, so the celebration can never be swallowed by an interaction
// handle that doesn't resolve.
const CONFETTI_MAX_DEFER_MS = 600;

type Phase = 'verifying' | 'confirmed' | 'error';

export default function ConfirmationScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    id?: string;
    eventId?: string;
    title?: string;
    poster?: string;
    date?: string;
    time?: string;
    venue?: string;
    city?: string;
    venueAddress?: string;
    venueLat?: string;
    venueLng?: string;
    venueMapsUrl?: string;
    pass?: string;
    status?: string;
    qr?: string;
    serial?: string;
    // Background-verification payload (present only when arriving fresh from a paid checkout).
    verify?: string;
    rzpOrderId?: string;
    rzpPaymentId?: string;
    rzpSignature?: string;
    reservationId?: string;
    reservationToken?: string;
    bookingId?: string;
    email?: string;
  }>();

  const needsVerify = params.verify === '1';
  const { user } = useAuthStore();

  // Claim the celebration once, on mount. A ticket opened from My Tickets has no
  // armed token, so it simply never celebrates. The lazy useState initialiser
  // matters: it runs exactly once per mount, so re-renders can't re-claim.
  const [earnedCelebration] = useState(() => consumeCelebration(params.bookingId));
  // Flipped off once the burst has played out, which unmounts the cannons. Left
  // mounted they keep a finished animation's last frame pinned on the screen —
  // that's the "frozen confetti" that used to sit over the ticket.
  const [confettiPlaying, setConfettiPlaying] = useState(false);

  const [phase, setPhase] = useState<Phase>(needsVerify ? 'verifying' : 'confirmed');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  // Best-known ticket data; the real QR token + price fill in after verification.
  const [real, setReal] = useState<{
    qr?: string;
    serial?: string;
    passName?: string;
    price?: number;
    currency?: string;
    persons?: number;
  }>({
    qr: params.qr,
    serial: params.serial,
    passName: params.pass,
  });
  // Total admits on this booking — drives the Vibes flow (1 → partner, 2+ → group).
  const [ticketQty, setTicketQty] = useState<number>(0);
  const ran = useRef(false);

  // Transient network failures shouldn't cost the user a paid-for ticket, so a
  // verify that fails on connectivity (or a 5xx) is retried with backoff before
  // we admit defeat. A 4xx is the server's final answer — don't hammer it.
  const verifyWithRetry = async (attempt = 1): Promise<void> => {
    try {
      await paymentService!.verify(
        {
          razorpay_order_id: params.rzpOrderId ?? '',
          razorpay_payment_id: params.rzpPaymentId ?? '',
          razorpay_signature: params.rzpSignature ?? '',
        },
        {
          reservationId: params.reservationId || undefined,
          reservationToken: params.reservationToken || undefined,
        },
        params.email || undefined,
      );
    } catch (err: any) {
      const isRetryable = !err?.status || err.status >= 500;
      if (isRetryable && attempt < 3) {
        await new Promise((resolve) => setTimeout(resolve, attempt * 2000));
        return verifyWithRetry(attempt + 1);
      }
      throw err;
    }
  };

  // Background verification (runs once). The gateway already succeeded; here we
  // confirm the payment server-side and fetch the issued ticket without blocking
  // the user behind a separate processing screen.
  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    (async () => {
      if (needsVerify) {
        if (!paymentService) { setPhase('confirmed'); return; }
        try {
          await verifyWithRetry();
          // Verified — this booking no longer needs rescuing on next launch.
          await PaymentRecoveryService.clearActiveSession();
        } catch (e: any) {
          setErrorMsg(
            e?.message ||
              'We couldn\'t verify your payment just now. If you were charged, your ticket will be issued shortly — our team is on it.',
          );
          setPhase('error');
          return;
        }
      }

      try {
        if (params.bookingId) {
          const booking = await bookingService.getBookingById(params.bookingId);
          const t = booking.tickets?.[0];
          if (t) {
            setReal({
              qr: t.qrToken || t.ticketNumber || t.id,
              serial: t.ticketNumber,
              passName: t.passName,
              price: t.price,
              currency: t.currency,
              persons: t.persons,
            });
          }
          // Sum admits across every issued ticket on the booking so Vibes knows
          // whether to look for a partner (1) or a squad (2+).
          const qty = (booking.tickets ?? []).reduce(
            (sum, tk) => sum + (tk.quantity && tk.quantity > 0 ? tk.quantity : 1),
            0,
          );
          if (qty > 0) setTicketQty(qty);
        }
      } catch {
        // ignore — non-fatal
      }
      setPhase('confirmed');
    })();
  }, [needsVerify, params.bookingId]);

  // Celebratory feedback the moment we're confirmed.
  useEffect(() => {
    if (phase === 'confirmed') {
      haptics.success();
    } else if (phase === 'error') {
      haptics.warning();
    }
  }, [phase]);

  // Fire the burst once the ticket is genuinely issued, then tear the cannons
  // down when it's over so no confetti lingers over the ticket.
  // Mounting ~280 views is expensive, so we wait for the screen transition and
  // entering animations to finish before doing it. On the coins path `phase` is
  // already 'confirmed' at mount, so without this the burst would be created
  // mid-transition and drop frames on exactly the moment that should feel best.
  // A fallback timer guarantees it still fires if the interaction handle stalls.
  useEffect(() => {
    if (!earnedCelebration || phase !== 'confirmed') return;

    let done: ReturnType<typeof setTimeout> | null = null;
    let fired = false;
    const fire = () => {
      if (fired) return;
      fired = true;
      setConfettiPlaying(true);
      done = setTimeout(() => setConfettiPlaying(false), CONFETTI_LIFETIME_MS);
    };

    const handle = InteractionManager.runAfterInteractions(fire);
    const fallback = setTimeout(fire, CONFETTI_MAX_DEFER_MS);

    return () => {
      handle.cancel();
      clearTimeout(fallback);
      if (done) clearTimeout(done);
    };
  }, [earnedCelebration, phase]);

  // The ticket is scaled to fit whatever vertical space is left, which can only
  // be known after layout. Painting it at scale 1 first and correcting on the
  // next frame makes the card visibly jump on shorter screens, so it stays
  // transparent for that one frame and the parent's fade-in covers the reveal.
  const [ticketScale, setTicketScale] = useState(1);
  const [ticketMeasured, setTicketMeasured] = useState(false);
  const onTicketWrapLayout = (e: LayoutChangeEvent) => {
    const available = e.nativeEvent.layout.height - SPACING.xl;
    const next = Math.min(1, Math.max(0.7, available / TICKET_HEIGHT));
    setTicketScale((prev) => (Math.abs(prev - next) > 0.01 ? next : prev));
    setTicketMeasured(true);
  };

  // `useLocalSearchParams` hands back a NEW object on every render, so memoising
  // on `params` itself recomputes the ticket each time — which gives TicketCard a
  // fresh `item` prop, defeats its React.memo, and re-generates the QR's SVG
  // paths on every parent render. Depending on the primitive fields instead keeps
  // the ticket referentially stable, so the QR is built once and the card stays
  // perfectly still while the confetti plays.
  const {
    id: pId, eventId: pEventId, title: pTitle, poster: pPoster, venue: pVenue,
    city: pCity, date: pDate, time: pTime, pass: pPass, status: pStatus,
    qr: pQr, serial: pSerial, venueAddress: pVenueAddress,
    venueLat: pVenueLat, venueLng: pVenueLng,
  } = params;
  const userName = user?.name;

  const ticket = useMemo<TicketDisplay>(
    () => ({
      id: pId ?? 'ticket',
      eventId: pEventId ?? '',
      eventTitle: pTitle ?? 'Your Event',
      eventImage: pPoster ?? '',
      venueName: pVenue ?? '',
      city: pCity ?? '',
      dates: pDate ?? '',
      time: pTime ?? '',
      passName: real.passName ?? pPass ?? 'Pass',
      isOfflineReady: true,
      status: (pStatus as TicketDisplay['status']) ?? 'active',
      qrValue: real.qr || pQr || pId || '',
      serial: real.serial || pSerial || undefined,
      venueAddress: pVenueAddress || undefined,
      venueLat: pVenueLat ? Number(pVenueLat) : undefined,
      venueLng: pVenueLng ? Number(pVenueLng) : undefined,
      price: real.price,
      currency: real.currency,
      holderName: userName,
      persons: real.persons,
    }),
    [
      pId, pEventId, pTitle, pPoster, pVenue, pCity, pDate, pTime, pPass,
      pStatus, pQr, pSerial, pVenueAddress, pVenueLat, pVenueLng,
      real, userName,
    ],
  );

  // Venue → Google Maps target for the "Get Directions" action. Uses the real
  // venue coordinates (passed from checkout) when available for a precise pin,
  // falling back to a name/address/city text search.
  const lat = params.venueLat ? Number(params.venueLat) : undefined;
  const lng = params.venueLng ? Number(params.venueLng) : undefined;
  const mapTarget = {
    name: params.venue,
    address: params.venueAddress || undefined,
    city: params.city,
    lat: Number.isFinite(lat) ? lat : undefined,
    lng: Number.isFinite(lng) ? lng : undefined,
    mapsUrl: (params.venueMapsUrl as string) || undefined,
  };
  const canOpenMaps = isMappable(mapTarget);
  const openDirections = () => {
    haptics.tap();
    void openInMaps(mapTarget);
  };

  const header = useMemo(() => {
    switch (phase) {
      case 'verifying':
        return { title: 'Securing your ticket', subtitle: 'Confirming your payment — just a sec' };
      case 'error':
        return { title: 'Almost there', subtitle: 'We hit a snag verifying your payment' };
      default:
        return { title: 'Booking Confirmed!', subtitle: 'Your ticket is ready — see you there' };
    }
  }, [phase]);

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.topBar}>
        <Pressable
          onPress={() => {
            haptics.tap();
            router.replace('/(tabs)/home');
          }}
          hitSlop={10}
          style={styles.backBtn}
          accessibilityRole="button"
          accessibilityLabel="Go to home"
        >
          <ArrowLeft size={rs.ms(24)} color={COLORS.textSecondary} />
        </Pressable>
      </View>

      {/* Header — adapts to phase */}
      <Animated.View entering={FadeInDown.duration(350)} style={styles.headerWrap}>
        <View style={[styles.statusCircle, phase === 'error' && styles.statusCircleError, phase === 'verifying' && styles.statusCircleVerifying]}>
          {phase === 'verifying' ? (
            <ActivityIndicator color={COLORS.royalPurple} />
          ) : phase === 'error' ? (
            <AlertTriangle size={rs.ms(24)} color={COLORS.white} />
          ) : (
            <IconCheck size={rs.ms(26)} color={COLORS.appBlack} />
          )}
        </View>
        <Animated.Text key={header.title} entering={FadeIn.duration(220)} style={styles.title}>
          {header.title}
        </Animated.Text>
        <View style={styles.subtitleRow}>
          <Text style={styles.subtitle}>{header.subtitle}</Text>
          {phase === 'confirmed' ? <Zap size={rs.ms(14)} color={COLORS.textSecondary} /> : null}
        </View>
      </Animated.View>

      {/* Body — ticket (with securing mask) or error card */}
      {phase === 'error' ? (
        <View style={styles.ticketWrap}>
          <Animated.View entering={FadeIn.duration(300)} style={styles.errorCard}>
            <View style={styles.errorIcon}>
              <AlertTriangle size={rs.ms(22)} color={COLORS.danger} />
            </View>
            <Text style={styles.errorTitle}>Payment not yet verified</Text>
            <Text style={styles.errorBody}>{errorMsg}</Text>
          </Animated.View>
        </View>
      ) : (
        <Animated.View entering={FadeIn.delay(80).duration(400)} style={styles.ticketWrap} onLayout={onTicketWrapLayout}>
          <View style={{ transform: [{ scale: ticketScale }], opacity: ticketMeasured ? 1 : 0 }}>
            <TicketCard item={ticket} width={SCREEN_WIDTH * 0.82} />
          </View>

          {/* Securing mask — hides the not-yet-verified QR without an extra screen */}
          {phase === 'verifying' ? (
            <Animated.View entering={FadeIn.duration(200)} exiting={FadeOut.duration(220)} style={styles.securingMask} pointerEvents="none">
              <View style={styles.securingPill}>
                <ShieldCheck size={rs.ms(15)} color={COLORS.success} />
                <Text style={styles.securingText}>Securing your ticket…</Text>
              </View>
            </Animated.View>
          ) : null}
        </Animated.View>
      )}

      {/* Actions — adapt to phase */}
      <Animated.View entering={FadeInDown.delay(200).duration(400)} style={[styles.actions, { paddingBottom: insets.bottom + SPACING.lg }]}>
        {phase === 'error' ? (
          <>
            <GradientButton
              title="View My Tickets"
              onPress={() => {
                router.replace('/(tabs)/bookings');
              }}
              size="lg"
              fullWidth
            />
            <Pressable
              onPress={() => {
                haptics.tap();
                router.push('/help' as any);
              }}
              style={styles.supportRow}
              accessibilityRole="button"
              accessibilityLabel="Contact support"
            >
              <LifeBuoy size={rs.ms(15)} color={COLORS.textSecondary} />
              <Text style={styles.ticketsLink}>Contact support</Text>
            </Pressable>
          </>
        ) : (
          <>
            <GradientButton
              title="✦ Find your vibe"
              onPress={() => {
                router.push(
                  `/vibes/select?eventId=${encodeURIComponent(params.eventId ?? '')}&title=${encodeURIComponent(params.title ?? 'Your Event')}&poster=${encodeURIComponent(params.poster ?? '')}&pass=${encodeURIComponent(real.passName ?? params.pass ?? '')}${ticketQty > 0 ? `&qty=${ticketQty}` : ''}` as any,
                );
              }}
              size="lg"
              fullWidth
              disabled={phase === 'verifying'}
              holo
              shimmer
            />
            {canOpenMaps && (
              <Pressable
                onPress={openDirections}
                disabled={phase === 'verifying'}
                style={[styles.directionsBtn, phase === 'verifying' && styles.linkDisabled]}
                accessibilityRole="button"
                accessibilityLabel={`Get directions to ${params.venue || 'the venue'} in Google Maps`}
              >
                <Navigation size={rs.ms(16)} color={COLORS.neonPink} strokeWidth={2} />
                <Text style={styles.directionsBtnText}>Get Directions</Text>
              </Pressable>
            )}
            <Text
              style={[styles.ticketsLink, phase === 'verifying' && styles.linkDisabled]}
              onPress={
                phase === 'verifying'
                  ? undefined
                  : () => {
                      haptics.tap();
                      router.replace('/(tabs)/bookings');
                    }
              }
            >
              View My Tickets
            </Text>
          </>
        )}
      </Animated.View>

      {/* Payment-success celebration — a party-popper "boom" from both bottom
          corners the moment the ticket is confirmed. Two staggered cannons give
          the burst a fuller, double-pop feel. Fires once per booking and only
          for the booking that just happened; see lib/celebration. */}
      {confettiPlaying && (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <ConfettiCannon
            count={CONFETTI_COUNT}
            origin={{ x: -12, y: CANNON_Y }}
            autoStart
            autoStartDelay={0}
            fadeOut
            explosionSpeed={520}
            fallSpeed={3200}
            colors={CONFETTI_COLORS}
          />
          <ConfettiCannon
            count={CONFETTI_COUNT}
            origin={{ x: SCREEN_WIDTH + 12, y: CANNON_Y }}
            autoStart
            autoStartDelay={140}
            fadeOut
            explosionSpeed={520}
            fallSpeed={3200}
            colors={CONFETTI_COLORS}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.appBlack, paddingHorizontal: SCREEN_PADDING },
  topBar: { height: rs.ms(44), justifyContent: 'center' },
  backBtn: { width: rs.ms(40), height: rs.ms(40), alignItems: 'flex-start', justifyContent: 'center' },
  headerWrap: { alignItems: 'center', marginTop: SPACING.md },
  statusCircle: {
    width: rs.ms(56),
    height: rs.ms(56),
    borderRadius: rs.ms(28),
    backgroundColor: COLORS.success,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.lg,
  },
  statusCircleVerifying: { backgroundColor: 'rgba(163,92,255,0.16)', borderWidth: 1, borderColor: 'rgba(163,92,255,0.4)' },
  statusCircleError: { backgroundColor: COLORS.danger },
  title: { fontFamily: FONTS.semiBold, fontSize: rs.fs(24), color: COLORS.textPrimary, textAlign: 'center' },
  subtitleRow: { flexDirection: 'row', alignItems: 'center', gap: rs.ms(4), marginTop: SPACING.xs },
  subtitle: { ...TYPOGRAPHY.bodySmall, color: COLORS.textSecondary, textAlign: 'center' },
  ticketWrap: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  securingMask: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: rs.ms(28) },
  securingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs.ms(7),
    backgroundColor: 'rgba(5,5,10,0.9)',
    borderWidth: 1,
    borderColor: COLORS.stroke,
    borderRadius: RADIUS.full,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
  },
  securingText: { ...TYPOGRAPHY.caption, fontFamily: FONTS.medium, color: COLORS.textPrimary },
  errorCard: {
    width: '100%',
    backgroundColor: COLORS.glassCard,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    borderColor: 'rgba(255,59,95,0.3)',
    padding: SPACING.xl,
    alignItems: 'center',
  },
  errorIcon: {
    width: rs.ms(48),
    height: rs.ms(48),
    borderRadius: rs.ms(24),
    backgroundColor: 'rgba(255,59,95,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.md,
  },
  errorTitle: { fontFamily: FONTS.semiBold, fontSize: rs.fs(18), color: COLORS.textPrimary, marginBottom: SPACING.sm, textAlign: 'center' },
  errorBody: { ...TYPOGRAPHY.bodySmall, color: COLORS.textSecondary, textAlign: 'center', lineHeight: rs.fs(21) },
  actions: { alignItems: 'center', paddingTop: SPACING.lg, gap: SPACING.md },
  supportRow: { flexDirection: 'row', alignItems: 'center', gap: rs.ms(6), paddingVertical: SPACING.xs },
  ticketsLink: { fontFamily: FONTS.semiBold, fontSize: rs.fs(14), color: COLORS.textSecondary, paddingVertical: SPACING.xs },
  linkDisabled: { opacity: 0.4 },
  directionsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: rs.ms(8),
    height: rs.ms(48),
    alignSelf: 'stretch',
    borderRadius: RADIUS.button,
    backgroundColor: 'rgba(255,79,163,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,79,163,0.35)',
  },
  directionsBtnText: { fontFamily: FONTS.semiBold, fontSize: rs.fs(15), color: COLORS.neonPink },
});
