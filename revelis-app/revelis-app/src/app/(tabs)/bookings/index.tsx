import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, ScrollView, Pressable, Image, StyleSheet, Dimensions, FlatList } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { useRouter, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  FadeInDown,
} from 'react-native-reanimated';
import * as haptics from '@/lib/haptics';
import { COLORS, TYPOGRAPHY, SPACING, RADIUS, FONTS } from '@/constants/theme';
import { SCREEN_PADDING } from '@/constants/layout';
import { GradientButton, GlassBackButton } from '@/components/ui';
import { TicketDisplay, TICKET_CARD_HEIGHT } from '@/components/shared/TicketCard';
import TicketDeck from '@/components/shared/TicketDeck';
import { TicketCardSkeleton } from '@/components/skeletons';
import { useDelayedLoading } from '@/hooks/useDelayedLoading';
import {
  IconLocation,
  IconCalendar,
  IconChevronRight,
} from '@/components/icons';
import { useBookingStore } from '@/stores/booking.store';
import { useAuthStore } from '@/stores/auth.store';
import { useFeaturedEvents, useTrendingEvents, useRecommendedEvents } from '@/features/events';
import { useTabBarScroll } from '@/hooks/useTabBarScroll';
import * as rs from '@/lib/responsive';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// Carousel static sizing constants.
const CARD_WIDTH = SCREEN_WIDTH * 0.74;
const CARD_HEIGHT = TICKET_CARD_HEIGHT;
const STACK_SIZE = 3;
const CAROUSEL_TOP_OFFSET = 16;
// The stacked cards sit directly behind the front one rather than peeking out
// below it, so the deck only needs room for a single card plus the pagination
// capsule underneath.
const CAROUSEL_CONTAINER_HEIGHT = CAROUSEL_TOP_OFFSET + CARD_HEIGHT + 64;

const SCREEN_GRADIENT = ['#541405', '#240600', '#0C0200', '#000000'] as const;

type TabId = 'upcoming' | 'past';

const fmtDate = (iso?: string) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

const fmtTime = (iso?: string) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
};

export default function BookingsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const onTabScroll = useTabBarScroll();
  const [activeTab, setActiveTab] = useState<TabId>('upcoming');
  const [activeIndex, setActiveIndex] = useState(0);
  const user = useAuthStore((s) => s.user);
  const bookings = useBookingStore((s) => s.bookings);
  const fetchBookings = useBookingStore((s) => s.fetchBookings);
  const isLoadingBookings = useBookingStore((s) => s.isLoadingBookings);
  const { data: featuredEvents = [] } = useFeaturedEvents(user?.city ?? '');
  const { data: trendingEvents = [] } = useTrendingEvents(user?.city ?? '');
  const { data: recommendedEvents = [] } = useRecommendedEvents(user?.city ?? '', user?.id);

  useEffect(() => {
    if (user) fetchBookings(user.id);
  }, [user]);

  // Re-fetch on every focus so a ticket whose event just ended while the app
  // sat in the background (or on another tab) moves into Past automatically
  // instead of waiting for some unrelated state change to trigger a recompute.
  useFocusEffect(
    useCallback(() => {
      if (user) fetchBookings(user.id);
    }, [user]),
  );

  const allEvents = useMemo(() => [...featuredEvents, ...recommendedEvents, ...trendingEvents], [featuredEvents, recommendedEvents, trendingEvents]);

  // Build ticket cards from the user's REAL bookings only. One card per issued
  // ticket so every card carries its own scannable QR token. Event details come
  // from the ticket's snapshot (backend), falling back to a loaded event.
  const { upcomingTickets, pastTickets } = useMemo(() => {
    const now = Date.now();
    const upcoming: TicketDisplay[] = [];
    const past: TicketDisplay[] = [];

    const paidBookings = bookings.filter(
      (b) => b.paymentStatus === 'completed' || b.paymentStatus === 'refunded',
    );

    for (const b of paidBookings) {
      const ev = allEvents.find((e) => e.id === b.eventId);
      const tickets = b.tickets && b.tickets.length > 0 ? b.tickets : [];

      // Each issued ticket → its own card (unique QR).
      const rows = tickets.length > 0 ? tickets : [null];

      rows.forEach((t, i) => {
        const eventTitle = t?.eventTitle || ev?.title || 'Your Event';
        const eventImage = t?.eventImage || ev?.images?.[0] || '';
        const venueName = t?.venueName || ev?.venue?.name || '';
        const city = t?.city || ev?.venue?.city || '';
        // Prefer the ticket's own booked occurrence date/time over the event span.
        const dateIso = t?.eventDate || ev?.startDate || b.createdAt;
        const time = fmtTime(t?.eventDate) || ev?.startTime || fmtTime(ev?.startDate);

        const rawStatus = t?.status ?? (b.paymentStatus === 'refunded' ? 'cancelled' : 'active');
        // A ticket only expires once the event has actually ENDED — using the
        // start date here would flip a ticket to "past" the moment the event
        // begins, hiding it while the holder is still meant to use it.
        const endIso = t?.eventEndDate || ev?.endDate || dateIso;
        const endMs = endIso ? new Date(endIso).getTime() : NaN;
        const datePassed = !Number.isNaN(endMs) && endMs < now;
        const isPast =
          rawStatus === 'used' || rawStatus === 'cancelled' || rawStatus === 'expired' || datePassed;

        const displayStatus: TicketDisplay['status'] =
          rawStatus === 'used'
            ? 'used'
            : rawStatus === 'cancelled' || rawStatus === 'expired'
              ? 'expired'
              : datePassed
                ? 'expired'
                : 'active';

        // The QR encodes the backend's per-ticket token (unique + scannable);
        // never the booking id. Fall back keeps it non-empty for legacy rows.
        const qrValue = t?.qrToken || t?.ticketNumber || t?.id || b.id;

        const card: TicketDisplay = {
          id: t?.id || `${b.id}-${i}`,
          eventId: b.eventId,
          eventTitle,
          eventImage,
          venueName,
          city,
          dates: fmtDate(dateIso),
          time,
          passName: t?.passName || 'Pass',
          isOfflineReady: t?.isOfflineReady ?? false,
          status: displayStatus,
          qrValue,
          serial: t?.ticketNumber,
          venueAddress: t?.venueAddress,
          venueLat: t?.venueLat,
          venueLng: t?.venueLng,
          venueMapsUrl: t?.venueMapsUrl,
          price: t?.price,
          currency: t?.currency,
          holderName: user?.name,
          persons: t?.persons,
        };

        (isPast ? past : upcoming).push(card);
      });
    }

    return { upcomingTickets: upcoming, pastTickets: past };
  }, [bookings, allEvents, user?.name]);

  const tickets = activeTab === 'upcoming' ? upcomingTickets : pastTickets;

  // Skeleton only on the very first load (no cached bookings yet); the delayed
  // gate skips it for fast loads and prevents an empty-state flash.
  const showSkeleton = useDelayedLoading(isLoadingBookings && bookings.length === 0);

  return (
    <View style={[styles.screen, { paddingTop: insets.top, backgroundColor: COLORS.appBlack }]}>
      {/* Immersive Stack Header (same as Profile & Chat) */}
      <View style={styles.header}>
        <GlassBackButton onPress={() => router.replace('/(tabs)/home')} />
        <View style={styles.headerInfo}>
          <Text style={styles.headerTitle}>My Tickets</Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + SPACING.xl }]}
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        bounces={false}
        onScroll={onTabScroll}
        scrollEventThrottle={16}
      >
        {/* Tabs - Frosted Segmented control */}
        <Animated.View entering={FadeInDown.delay(100).duration(400)}>
          <View style={styles.tabRow}>
            {(['upcoming', 'past'] as TabId[]).map((tab) => {
              const isActive = activeTab === tab;
              const count = tab === 'upcoming' ? upcomingTickets.length : pastTickets.length;
              const label = tab === 'upcoming' ? `Upcoming (${count})` : `Past (${count})`;
              return (
                <Pressable
                  key={tab}
                  onPress={() => {
                    haptics.tap();
                    setActiveTab(tab);
                    setActiveIndex(0);
                  }}
                  style={[styles.tab, isActive && styles.tabActive]}
                >
                  <Text style={[styles.tabText, isActive && styles.tabTextActive]}>
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Animated.View>

        {/* Swipable Carousel — same UI for Upcoming & Past tickets */}
        {showSkeleton ? (
          <Animated.View entering={FadeInDown.delay(200).duration(400)} style={styles.carouselContainer}>
            <TicketCardSkeleton width={CARD_WIDTH} />
          </Animated.View>
        ) : tickets.length === 0 ? (
          <Animated.View entering={FadeInDown.delay(200).duration(400)} style={styles.emptyState}>
            <Text style={styles.emptyTitle}>
              {activeTab === 'upcoming' ? 'No upcoming tickets' : 'No past tickets'}
            </Text>
            <Text style={styles.emptySub}>
              {activeTab === 'upcoming'
                ? 'Book an event and your tickets will appear here.'
                : 'Tickets from events you’ve attended will show up here.'}
            </Text>
            {activeTab === 'upcoming' && (
              <View style={styles.emptyCta}>
                <GradientButton
                  title="Explore events"
                  onPress={() => {
                    router.replace('/(tabs)/home');
                  }}
                  size="md"
                />
              </View>
            )}
          </Animated.View>
        ) : (
        <Animated.View entering={FadeInDown.delay(200).duration(400)} style={styles.carouselContainer}>
          <TicketDeck
            key={activeTab}
            tickets={tickets}
            width={CARD_WIDTH}
            height={CARD_HEIGHT}
            visibleCount={STACK_SIZE}
            onIndexChange={setActiveIndex}
            onSwiped={() => haptics.tap()}
            onTapCard={(cardIndex) => {
              haptics.tap();
              const t = tickets[cardIndex] ?? tickets[0];
              router.push({
                pathname: '/confirmation',
                params: {
                  id: t.id,
                  eventId: t.eventId,
                  title: t.eventTitle,
                  poster: t.eventImage,
                  date: t.dates,
                  time: t.time,
                  venue: t.venueName,
                  city: t.city,
                  venueAddress: t.venueAddress ?? '',
                  venueLat: t.venueLat != null ? String(t.venueLat) : '',
                  venueLng: t.venueLng != null ? String(t.venueLng) : '',
                  venueMapsUrl: t.venueMapsUrl ?? '',
                  pass: t.passName,
                  status: t.status,
                  qr: t.qrValue ?? '',
                  serial: t.serial ?? '',
                },
              });
            }}
          />

          {/* Carousel Pagination Dots in Capsule */}
          <View style={styles.paginationRow}>
            <View style={styles.paginationCapsule}>
              {tickets.map((_, idx) => (
                <View
                  key={idx}
                  style={[
                    styles.pageDot,
                    activeIndex === idx && styles.pageDotActive
                  ]}
                />
              ))}
            </View>
          </View>
        </Animated.View>
        )}

      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  scrollContent: {
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: SPACING.lg,
  },

  // Immersive Header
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

  // Frosted Segmented Tabs
  tabRow: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: RADIUS.full,
    padding: rs.ms(4),
    marginBottom: SPACING.xl,
  },
  tab: {
    flex: 1,
    paddingVertical: rs.ms(10),
    borderRadius: RADIUS.full,
    alignItems: 'center',
  },
  tabActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  tabText: {
    fontFamily: FONTS.semiBold,
    fontSize: rs.fs(13),
    fontWeight: '600',
    color: COLORS.mutedText,
  },
  tabTextActive: {
    color: COLORS.textPrimary,
  },

  // Help Footer
  helpSection: {
    alignItems: 'center',
    paddingVertical: SPACING.xl,
  },
  helpTitle: {
    fontFamily: FONTS.semiBold,
    fontSize: rs.fs(14),
    color: COLORS.textSecondary,
  },
  helpSub: {
    fontFamily: FONTS.regular,
    fontSize: rs.fs(12),
    color: COLORS.mutedText,
    marginTop: rs.ms(4),
  },

  // Empty state
  emptyState: {
    height: rs.ms(420),
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.xl,
  },
  emptyTitle: {
    fontFamily: FONTS.semiBold,
    fontSize: rs.fs(18),
    fontWeight: '700',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  emptySub: {
    fontFamily: FONTS.regular,
    fontSize: rs.fs(13),
    color: COLORS.mutedText,
    textAlign: 'center',
    marginTop: SPACING.sm,
    lineHeight: rs.fs(19),
  },
  emptyCta: {
    marginTop: SPACING.xl,
  },

  // Carousel container — the deck sits at the top under CAROUSEL_TOP_OFFSET and
  // the pagination capsule takes the fixed strip left below it.
  carouselContainer: {
    height: CAROUSEL_CONTAINER_HEIGHT,
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingTop: CAROUSEL_TOP_OFFSET,
    marginVertical: SPACING.xs,
    position: 'relative',
    width: '100%',
  },

  // Pagination Dot Capsule
  paginationRow: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  paginationCapsule: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: rs.ms(8),
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: rs.ms(12),
    paddingVertical: rs.ms(5),
    paddingHorizontal: rs.ms(10),
  },
  pageDot: {
    width: rs.ms(8),
    height: rs.ms(8),
    borderRadius: rs.ms(4),
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
  },
  pageDotActive: {
    backgroundColor: '#FFFFFF', // Clean white active dot matching mockup
  },
});
