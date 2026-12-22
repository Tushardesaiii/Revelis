import React, { useState } from 'react';
import { View, Image, ScrollView, Pressable, StyleSheet, Share } from 'react-native';
import { Text } from '@/components/ui/AppText';
import Animated, {
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  interpolate,
  Extrapolation,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as haptics from '@/lib/haptics';
import { COLORS, TYPOGRAPHY, FONTS, SPACING, RADIUS, EFFECTS } from '@/constants/theme';
import { SCREEN_WIDTH, SCREEN_PADDING, HERO_HEIGHT } from '@/constants/layout';
import {
  GlassCard,
  GradientButton,
  GlassBackButton,
  Divider,
} from '@/components/ui';
import {
  IconShare,
  IconHeart,
  IconHeartFilled,
  IconCalendar,
  IconLocation,
  IconChevronRight,
} from '@/components/icons';
import { artistImage } from '@/services/mock/images';
import type { Event } from '@/types';
import { useAuthStore } from '@/stores/auth.store';
import { useBookingStore } from '@/stores/booking.store';
import { useLikesStore } from '@/stores/likes.store';
import { openInMaps, hasRealCoords, haversineKm, formatDistance } from '@/lib/maps';

import { Navigation } from 'lucide-react-native';
import * as rs from '@/lib/responsive';

// Height of the nav/header bar (below the status bar). Title + back + actions
// are all vertically centered within this band so they sit on one line.
const HEADER_BAR_HEIGHT = 60;
const NAV_BTN_SIZE = 40;

function formatTime12h(time?: string): string {
  if (!time) return '';
  const m = time.match(/^(\d{1,2}):(\d{2})/);
  if (!m) return time;
  let h = parseInt(m[1], 10);
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${m[2]} ${ampm}`;
}

interface ExpandableSection {
  key: string;
  title: string;
  icon: React.ReactNode;
  renderContent: (event: Event) => React.ReactNode;
  /** When present and false, the section is hidden — keeps the page from showing
   *  an empty, "broken"-looking card when the backend has no data for it. */
  isVisible?: (event: Event) => boolean;
}

interface EventDetailViewProps {
  event: Event;
  /** Back handler for the floating nav button. Defaults to router.back(). */
  onBack?: () => void;
  /**
   * Custom sticky bottom bar. When omitted, the default "Book Now" price bar
   * is shown. Pass your own actions (e.g. Download / Share) to reuse this view
   * for an already-booked ticket.
   */
  bottomBar?: React.ReactNode;
  /**
   * Bottom padding of the scroll content, so the last section clears the
   * sticky bottom bar. Increase it when passing a taller custom bottomBar.
   */
  scrollBottomPadding?: number;
}

// One expand/collapse row (question or policy heading → body). Own state so
// each row toggles independently inside the "More" section.
function CollapsibleRow({ heading, body, last }: { heading: string; body: string; last?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={[styles.collapsibleRow, last && styles.linkRowLast]}>
      <Pressable
        style={styles.collapsibleHead}
        onPress={() => {
          haptics.tap();
          setOpen((o) => !o);
        }}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={heading}
      >
        <Text style={styles.linkRowText}>{heading}</Text>
        <View style={{ transform: [{ rotate: open ? '90deg' : '0deg' }] }}>
          <IconChevronRight size={rs.ms(16)} color={COLORS.textSecondary} />
        </View>
      </Pressable>
      {open && <Text style={styles.collapsibleBody}>{body}</Text>}
    </View>
  );
}

// The "More" section: real, organizer-authored FAQ + policies. Everything is
// data-driven — nothing renders if the event has no such content.
function MoreSection({ ev }: { ev: Event }) {
  const faq = ev.faq ?? [];
  const terms = ev.termsAndConditions?.trim();
  const cancellation = (ev.cancellationPolicy ?? ev.refundPolicy)?.trim();
  const rows: { heading: string; body: string }[] = [
    ...faq.map((f) => ({ heading: f.question, body: f.answer })),
    ...(cancellation ? [{ heading: 'Cancellation & Refund Policy', body: cancellation }] : []),
    ...(terms ? [{ heading: 'Terms & Conditions', body: terms }] : []),
  ];

  if (rows.length === 0) {
    return <Text style={styles.moreEmpty}>No additional details provided.</Text>;
  }
  return (
    <View>
      {faq.length > 0 && <Text style={styles.moreGroupLabel}>FREQUENTLY ASKED</Text>}
      {rows.map((r, i) => (
        <CollapsibleRow key={`${r.heading}-${i}`} heading={r.heading} body={r.body} last={i === rows.length - 1} />
      ))}
    </View>
  );
}

/**
 * Reusable event-detail UI: hero carousel, title/meta, and the expandable
 * info sections. Used by the Event Detail screen (browse → Book Now) and by
 * the ticket-detail view (already booked → Download / Share).
 */
export default function EventDetailView({ event: ev, onBack, bottomBar, scrollBottomPadding = 120 }: EventDetailViewProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const userCoords = useAuthStore((s) => s.coords);
  const { bookings } = useBookingStore();

  const hasTicket = bookings.some((b) => b.eventId === ev.id && b.paymentStatus === 'completed');

  // Likes — cross-screen optimistic state (filled heart everywhere it's shown).
  const liked = useLikesStore((s) => !!s.liked[ev.id]);
  const toggleLike = useLikesStore((s) => s.toggle);
  const hydrateLikes = useLikesStore((s) => s.hydrate);
  React.useEffect(() => {
    void hydrateLikes();
  }, [hydrateLikes]);

  const onToggleLike = () => {
    haptics.tap();
    void toggleLike(ev.id, ev.likeCount ?? 0);
  };

  // Share — native share sheet with a rich message + canonical event link.
  const onShare = async () => {
    haptics.tap();
    const url = `https://revelis.app/events/${ev.id}`;
    const bits = [
      ev.title,
      ev.venue?.name ? `📍 ${ev.venue.name}${ev.city ? `, ${ev.city}` : ''}` : ev.city,
    ].filter(Boolean);
    const message = `${bits.join('\n')}\n\nBook tickets on Revelis 🎟️\n${url}`;
    try {
      await Share.share({ title: ev.title, message, url });
    } catch {
      // User dismissed the sheet — nothing to do.
    }
  };

  const scrollY = useSharedValue(0);
  const [heroIndex, setHeroIndex] = useState(0);

  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (e) => {
      scrollY.value = e.contentOffset.y;
    },
  });

  const headerOpacity = useAnimatedStyle(() => ({
    opacity: interpolate(
      scrollY.value,
      [HERO_HEIGHT - 140, HERO_HEIGHT - 80],
      [0, 1],
      Extrapolation.CLAMP,
    ),
  }));

  // Hero match-score badge fades out as soon as you scroll.
  const badgeOpacity = useAnimatedStyle(() => {
    const o = interpolate(scrollY.value, [0, 90], [1, 0], Extrapolation.CLAMP);
    return { opacity: o };
  });

  const sections: ExpandableSection[] = [
    {
      key: 'artist',
      title: 'Artist',
      icon: null,
      isVisible: (event) => !!(event.artists?.length || event.artistLineup?.length),
      renderContent: (event) =>
        event.artists?.length ? (
          // Rich lineup (id/slug/photo) from the public event-detail fetch —
          // navigates by slug and shows the real artist photo + headliner role.
          <View style={styles.entityList}>
            {event.artists.map((artist) => (
              <Pressable
                key={artist.id || artist.slug || artist.name}
                style={styles.entityRow}
                onPress={() => router.push(`/artist/${encodeURIComponent(artist.slug || artist.id)}` as any)}
                accessibilityRole="button"
                accessibilityLabel={`Artist: ${artist.name}`}
              >
                <Image
                  source={{ uri: artist.photoUrl || artistImage(artist.name) }}
                  style={styles.entityAvatar}
                />
                <View style={{ flex: 1 }}>
                  <Text style={styles.sectionBodyBold}>{artist.name}</Text>
                  <Text style={styles.sectionBody}>
                    {artist.headline ? 'Headliner' : 'Performing live'}
                  </Text>
                </View>
                <IconChevronRight size={rs.ms(16)} color={COLORS.textSecondary} />
              </Pressable>
            ))}
          </View>
        ) : (
          // Fallback: plain lineup names (list/feed fetches without rich artists).
          <View style={styles.entityList}>
            {event.artistLineup.map((artist, i) => (
              <Pressable
                key={i}
                style={styles.entityRow}
                onPress={() => router.push(`/artist/${encodeURIComponent(artist)}` as any)}
                accessibilityRole="button"
                accessibilityLabel={`Artist: ${artist}`}
              >
                <Image
                  source={{ uri: artistImage(artist) }}
                  style={styles.entityAvatar}
                />
                <View style={{ flex: 1 }}>
                  <Text style={styles.sectionBodyBold}>{artist}</Text>
                  <Text style={styles.sectionBody}>Performing live</Text>
                </View>
                <IconChevronRight size={rs.ms(16)} color={COLORS.textSecondary} />
              </Pressable>
            ))}
          </View>
        ),
    },
    {
      key: 'about',
      title: 'About Event',
      icon: null,
      isVisible: (event) => !!event.description?.trim(),
      renderContent: (event) => (
        <Text style={styles.sectionBody}>{event.description}</Text>
      ),
    },
    {
      key: 'organizer',
      title: 'Organizer',
      icon: null,
      renderContent: (event) => {
        const org = event.organizer;
        const orgName = org?.name ?? 'Revelis Organizer';
        // Navigate by slug (preferred) or id; disable the row if neither exists.
        const target = org?.slug || org?.id || '';
        const subtitle = org?.bio || org?.city || 'View organizer profile';
        return (
          <Pressable
            style={styles.entityRow}
            onPress={() => target && router.push(`/organizer/${encodeURIComponent(target)}` as any)}
            disabled={!target}
            accessibilityRole="button"
            accessibilityLabel={`Organizer: ${orgName}`}
          >
            {org?.logoUrl ? (
              <Image source={{ uri: org.logoUrl }} style={styles.entityAvatar} />
            ) : (
              <View style={[styles.entityAvatar, styles.entityAvatarFallback]}>
                <Text style={styles.entityAvatarInitial}>{orgName.charAt(0).toUpperCase()}</Text>
              </View>
            )}
            <View style={{ flex: 1 }}>
              <View style={styles.entityNameRow}>
                <Text style={styles.sectionBodyBold} numberOfLines={1}>{orgName}</Text>
                {org?.verified ? (
                  <View style={styles.verifiedBadge}>
                    <Text style={styles.verifiedTick}>✓</Text>
                  </View>
                ) : null}
              </View>
              <Text style={styles.sectionBody} numberOfLines={1}>{subtitle}</Text>
            </View>
            {target ? <IconChevronRight size={rs.ms(16)} color={COLORS.textSecondary} /> : null}
          </Pressable>
        );
      },
    },
    {
      key: 'more',
      title: 'More',
      icon: null,
      renderContent: (ev) => <MoreSection ev={ev} />,
    },
  ];

  const heroImages = ev.images?.length ? ev.images : ['https://picsum.photos/800/600'];

  // Date / time / distance shown directly under the title. When the organizer
  // offers several dates we surface the count and let the buyer pick at booking.
  const occ = ev.dates ?? [];
  const fmtDay = (iso: string) =>
    new Date(iso).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  const sd = new Date(ev.startDate);
  const ed = new Date(ev.endDate);
  const rangeLabel =
    ev.startDate === ev.endDate
      ? sd.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
      : `${sd.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} – ${ed.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`;
  const multiDate = occ.length > 1;
  const dateLabel = multiDate
    ? `${occ.length} dates available`
    : occ.length === 1
      ? fmtDay(occ[0].startDateTime)
      : rangeLabel;
  const timeLabel = multiDate
    ? 'Choose your date when booking'
    : occ.length === 1
      ? `${new Date(occ[0].startDateTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })} onwards`
      : `${formatTime12h(ev.startTime)} onwards`;

  // Everything the maps helper needs to point the user at the real venue.
  const mapTarget = {
    name: ev.venue.name,
    address: ev.venue.address,
    city: ev.venue.city,
    lat: ev.venue.lat,
    lng: ev.venue.lng,
    mapsUrl: ev.venue.mapsUrl,
  };
  // Real distance — only when we have both the user's location and the venue's
  // coordinates. No fabricated "X km away" otherwise.
  const distanceLabel =
    userCoords && hasRealCoords(ev.venue)
      ? formatDistance(
          haversineKm(userCoords, { latitude: ev.venue.lat, longitude: ev.venue.lng }),
        )
      : null;
  // Secondary line under the venue name: prefer the real street address (unless
  // it's just a copy of the venue name, as older records store), else the city;
  // append the real distance when we can compute it.
  const addressLine =
    ev.venue.address && ev.venue.address.trim().toLowerCase() !== ev.venue.name.trim().toLowerCase()
      ? ev.venue.address
      : ev.venue.city;
  const locationSecondary = [addressLine, distanceLabel].filter(Boolean).join(' · ');

  const handleOpenMaps = () => {
    haptics.tap();
    void openInMaps(mapTarget);
  };

  return (
    <View style={styles.root}>
      {/* Sticky header overlay */}
      <Animated.View style={[styles.stickyHeader, { paddingTop: insets.top }, headerOpacity]}>
        <View style={styles.stickyHeaderBar}>
          <Text style={styles.stickyTitle} numberOfLines={1}>{ev.title}</Text>
        </View>
      </Animated.View>

      {/* Floating nav buttons */}
      <View style={[styles.floatingNav, { top: insets.top + (HEADER_BAR_HEIGHT - NAV_BTN_SIZE) / 2 }]}>
        <GlassBackButton onPress={() => (onBack ? onBack() : router.back())} />
        <View style={styles.navRightGroup}>
          <Pressable
            style={styles.navCircle}
            onPress={onShare}
            accessibilityRole="button"
            accessibilityLabel="Share event"
            accessibilityHint="Opens sharing options for this event"
          >
            <IconShare size={rs.ms(20)} color={COLORS.textPrimary} />
          </Pressable>
          <Pressable
            style={styles.navCircle}
            onPress={onToggleLike}
            accessibilityRole="button"
            accessibilityLabel={liked ? 'Unlike event' : 'Like event'}
            accessibilityState={{ selected: liked }}
            accessibilityHint="Likes this event"
          >
            {liked ? (
              <IconHeartFilled size={rs.ms(20)} color={COLORS.neonPink} />
            ) : (
              <IconHeart size={rs.ms(20)} color={COLORS.textPrimary} />
            )}
          </Pressable>
        </View>
      </View>


      <Animated.ScrollView
        onScroll={scrollHandler}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: scrollBottomPadding }}
      >
        {/* Hero image carousel */}
        <View style={styles.heroContainer}>
          <ScrollView
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={(e) =>
              setHeroIndex(Math.round(e.nativeEvent.contentOffset.x / SCREEN_WIDTH))
            }
          >
            {heroImages.map((uri, i) => (
              <Image key={i} source={{ uri }} style={styles.carouselImage} />
            ))}
          </ScrollView>

          <LinearGradient
            colors={['transparent', 'rgba(3,4,6,0.4)', 'rgba(3,4,6,0.95)', COLORS.appBlack]}
            locations={[0, 0.4, 0.75, 1]}
            style={styles.heroGradient}
            pointerEvents="none"
          />

          {/* Pagination dots */}
          {heroImages.length > 1 && (
            <View style={styles.heroDots} pointerEvents="none">
              {heroImages.map((_, i) => (
                <View
                  key={i}
                  style={[styles.heroDot, i === heroIndex && styles.heroDotActive]}
                />
              ))}
            </View>
          )}

        </View>

        {/* Content below hero */}
        <View style={styles.content}>
          <Text style={styles.title}>{ev.title}</Text>

          {/* Date & day · time */}
          <View style={styles.metaRow}>
            <View style={styles.metaIcon}>
              <IconCalendar size={rs.ms(22)} color={COLORS.neonPink} />
            </View>
            <View style={styles.metaTextWrap}>
              <Text style={styles.metaPrimary}>{dateLabel}</Text>
              <Text style={styles.metaSecondary}>{timeLabel}</Text>
            </View>
          </View>

          {/* Location — tap to open the real venue in Google Maps */}
          <Pressable
            style={styles.metaRow}
            onPress={handleOpenMaps}
            accessibilityRole="button"
            accessibilityLabel={`Open ${ev.venue.name} in Google Maps for directions`}
          >
            <View style={styles.metaIcon}>
              <IconLocation size={rs.ms(22)} color={COLORS.neonPink} />
            </View>
            <View style={styles.metaTextWrap}>
              <Text style={styles.metaPrimary} numberOfLines={1}>{ev.venue.name}</Text>
              {!!locationSecondary && (
                <Text style={styles.metaSecondary} numberOfLines={1}>
                  {locationSecondary}
                </Text>
              )}
            </View>
            <View style={styles.directionsPill}>
              <Navigation size={rs.ms(13)} color={COLORS.neonPink} strokeWidth={2} />
              <Text style={styles.directionsPillText}>Directions</Text>
            </View>
          </Pressable>

          <Divider spacing={SPACING.lg} />

          {/* Detail sections — always expanded. Sections with no data are hidden
              so the page never shows an empty, broken-looking card. */}
          {sections.filter((section) => !section.isVisible || section.isVisible(ev)).map((section) => (
            <View key={section.key} style={{ marginBottom: SPACING.md }}>
              <GlassCard hasBorder={false} borderRadius={RADIUS.card}>
                <View style={styles.sectionHeader}>
                  <View style={styles.sectionTitleRow}>
                    {section.icon}
                    <Text style={styles.sectionTitle}>{section.title}</Text>
                  </View>
                </View>
                <View style={styles.sectionContent}>
                  {section.renderContent(ev)}
                </View>
              </GlassCard>
            </View>
          ))}
        </View>
      </Animated.ScrollView>

      {/* Bottom bar — custom actions or the default Book Now price bar */}
      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + SPACING.sm }]}>
        {bottomBar ?? (
          <View style={styles.bottomBarContent}>
            <View style={styles.priceCol}>
              <Text style={styles.priceLabel}>Starts from</Text>
              <Text style={styles.priceValue}>
                {'₹'}{ev.priceFrom.toLocaleString('en-IN')}
                <Text style={styles.priceOnwards}>  onwards</Text>
              </Text>
            </View>
            <GradientButton
              title="Book Now"
              onPress={() => {
                router.push(`/event/pass-select?eventId=${ev.id}`);
              }}
              size="md"
              holo
              shimmer
            />
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.appBlack,
  },
  stickyHeader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 20,
    backgroundColor: COLORS.appBlack,
    paddingHorizontal: SCREEN_PADDING,
  },
  // The bar that vertically centers the title in line with the nav buttons.
  stickyHeaderBar: {
    height: HEADER_BAR_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stickyTitle: {
    ...TYPOGRAPHY.title,
    fontSize: rs.fs(19),
    fontWeight: '600',
    color: COLORS.textPrimary,
    textAlign: 'center',
    // Reserve space for the back button (left) and share/heart icons (right)
    // so the title stays centered in the gap instead of overlapping them.
    flex: 1,
    marginLeft: NAV_BTN_SIZE + SPACING.xs,
    marginRight: NAV_BTN_SIZE * 2 + SPACING.lg,
  },
  floatingNav: {
    position: 'absolute',
    left: SCREEN_PADDING,
    right: SCREEN_PADDING,
    zIndex: 30,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  navRightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  matchTopRight: {
    position: 'absolute',
    right: SCREEN_PADDING,
    zIndex: 30,
    alignItems: 'flex-end',
  },
  navCircle: {
    width: rs.ms(40),
    height: rs.ms(40),
    borderRadius: rs.ms(12),
    backgroundColor: EFFECTS.glassFill,
    borderWidth: 1,
    borderColor: COLORS.stroke,
    justifyContent: 'center',
    alignItems: 'center',
  },
  heroContainer: {
    height: HERO_HEIGHT,
    width: SCREEN_WIDTH,
    overflow: 'hidden',
  },
  carouselImage: {
    width: SCREEN_WIDTH,
    height: HERO_HEIGHT,
  },
  heroGradient: {
    ...StyleSheet.absoluteFillObject,
  },
  heroDots: {
    position: 'absolute',
    bottom: SPACING.lg,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: rs.ms(6),
  },
  heroDot: {
    width: rs.ms(6),
    height: rs.ms(6),
    borderRadius: rs.ms(3),
    backgroundColor: 'rgba(255,255,255,0.45)',
  },
  heroDotActive: {
    width: rs.ms(18),
    backgroundColor: COLORS.white,
  },
  content: {
    paddingHorizontal: SCREEN_PADDING,
    marginTop: SPACING.xxl,
  },
  title: {
    fontFamily: FONTS.semiBold,
    fontSize: rs.fs(23),
    lineHeight: rs.fs(30),
    color: COLORS.textPrimary,
    marginBottom: SPACING.sm,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    marginTop: SPACING.md,
  },
  metaIcon: {
    width: rs.ms(26),
    alignItems: 'center',
    justifyContent: 'center',
  },
  metaTextWrap: {
    flex: 1,
  },
  metaPrimary: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textPrimary,
    fontWeight: '600',
  },
  metaSecondary: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
    marginTop: rs.ms(1),
  },
  directionsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs.ms(5),
    paddingHorizontal: rs.ms(10),
    height: rs.ms(30),
    borderRadius: rs.ms(15),
    backgroundColor: 'rgba(255,79,163,0.10)',
    borderWidth: 1,
    borderColor: 'rgba(255,79,163,0.35)',
  },
  directionsPillText: {
    fontFamily: FONTS.medium,
    fontSize: rs.fs(12),
    color: COLORS.neonPink,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.lg,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  sectionTitle: {
    ...TYPOGRAPHY.body,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  sectionContent: {
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.lg,
  },
  sectionBody: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
    lineHeight: rs.fs(22),
  },
  sectionBodyBold: {
    ...TYPOGRAPHY.body,
    color: COLORS.textPrimary,
    fontWeight: '600',
    marginBottom: SPACING.xs,
  },
  entityList: {
    gap: SPACING.lg,
  },
  entityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  entityAvatar: {
    width: rs.ms(56),
    height: rs.ms(56),
    borderRadius: rs.ms(28),
    backgroundColor: COLORS.deepSurface,
  },
  entityAvatarFallback: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.stroke,
  },
  entityAvatarInitial: {
    ...TYPOGRAPHY.title,
    color: COLORS.lavender,
    fontWeight: '700',
  },
  entityNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  verifiedBadge: {
    width: rs.ms(16),
    height: rs.ms(16),
    borderRadius: rs.ms(8),
    backgroundColor: COLORS.cyanGlow,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.xs,
  },
  verifiedTick: {
    color: COLORS.appBlack,
    fontSize: rs.fs(10),
    fontWeight: '700',
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: SPACING.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.stroke,
  },
  linkRowLast: {
    borderBottomWidth: 0,
  },
  linkRowText: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textPrimary,
    fontWeight: '500',
    flex: 1,
    paddingRight: SPACING.sm,
  },
  collapsibleRow: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.stroke,
  },
  collapsibleHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: SPACING.md,
  },
  collapsibleBody: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
    lineHeight: rs.fs(21),
    paddingBottom: SPACING.md,
  },
  moreGroupLabel: {
    ...TYPOGRAPHY.caption,
    color: COLORS.mutedText,
    letterSpacing: 1.2,
    marginBottom: SPACING.xs,
  },
  moreEmpty: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.mutedText,
  },
  badgeWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  grayBadge: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    borderRadius: RADIUS.full,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs + 2,
  },
  grayBadgeText: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textPrimary,
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingTop: SPACING.md,
    backgroundColor: COLORS.appBlack,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.stroke,
  },
  bottomBarContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SCREEN_PADDING,
    gap: SPACING.md,
  },
  priceCol: {
    flexShrink: 1,
  },
  priceLabel: {
    ...TYPOGRAPHY.caption,
    color: COLORS.mutedText,
    marginBottom: rs.ms(1),
  },
  priceValue: {
    ...TYPOGRAPHY.title,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  priceOnwards: {
    ...TYPOGRAPHY.caption,
    color: COLORS.mutedText,
    fontWeight: '400',
  },
});
