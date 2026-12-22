import React, { useMemo, useState } from 'react';
import { View, Image, ScrollView, Pressable, StyleSheet, Alert, Share } from 'react-native';
import { Text } from '@/components/ui/AppText';
import Svg, { Defs, LinearGradient as SvgGradient, Stop, Circle } from 'react-native-svg';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as haptics from '@/lib/haptics';
import * as ExpoLinking from 'expo-linking';
import { COLORS, TYPOGRAPHY, SPACING, RADIUS } from '@/constants/theme';
import { SCREEN_PADDING } from '@/constants/layout';
import { GlassBackButton, Divider } from '@/components/ui';
import {
  IconShare,
  IconCalendar,
  IconLocation,
  IconCheck,
  IconChevronRight,
} from '@/components/icons';
import { artistImage } from '@/services/mock/images';
import { useArtist, useArtistEvents } from '@/features/artists';
import { ArtistDetailSkeleton } from '@/components/skeletons';
import { useDelayedLoading } from '@/hooks/useDelayedLoading';
import { openSocialLink, type SocialNetwork } from '@/lib/social-links';
import * as rs from '@/lib/responsive';

const EVENT_TABS = ['Upcoming Events', 'Past Events'];

// SVG gradient ring — clean even circle (no LinearGradient corner clipping).
const AVATAR_SIZE = 124;
const AVATAR_STROKE = 3;
const AVATAR_R = AVATAR_SIZE / 2 - AVATAR_STROKE / 2;
const AVATAR_IMG = AVATAR_SIZE - AVATAR_STROKE * 2;

function formatShortDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
}

export default function ArtistDetailScreen() {
  const { name: rawName } = useLocalSearchParams<{ name: string }>();
  // The route param can be a slug, an id, or a legacy artist name.
  const param = decodeURIComponent(rawName ?? 'Artist');
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState(0);

  // Real artist (by slug/id/name) from the backend directory. While loading we
  // show a skeleton; if not found we fall back to the param as a display name.
  const { data: artist, isLoading } = useArtist(param);
  // The single source of truth for this artist's shows: the backend event_artists
  // link (GET /public/artists/:idOrSlug/events). We key it off the RESOLVED artist
  // slug/id so it works even when the screen is opened by a legacy name — the raw
  // param is only used until the artist resolves.
  const artistKey = artist?.slug || artist?.id || param;
  const { data: artistEvents, isLoading: eventsLoading } = useArtistEvents(artistKey);
  const showSkeleton = useDelayedLoading(isLoading && !artist);

  // Resolved display fields — real data when found, name-derived fallback otherwise.
  const name = artist?.name ?? param;
  const avatar = artist?.coverUrl || artist?.photoUrl || artistImage(name);
  // Only the backend can vouch for an artist, so an unresolved one is never
  // badged as verified — and never gets a bio we invented for them. Both of
  // those read as real, sourced claims to anyone looking at this screen.
  const verified = artist?.verified ?? false;
  const bio = artist?.bio || artist?.shortBio || '';
  const genres = artist?.genres ?? [];
  // The stored values are scheme-less ("instagram.com/foo"), so every tap goes
  // through openSocialLink, which normalises them and prefers the native app.
  const socials = (
    [
      { label: 'Instagram', network: 'instagram', url: artist?.instagram },
      { label: 'YouTube', network: 'youtube', url: artist?.youtube },
      { label: 'Spotify', network: 'spotify', url: artist?.spotify },
      { label: 'Website', network: 'website', url: artist?.website },
    ] as const
  ).filter((s): s is typeof s & { url: string } => !!s.url);

  const openSocial = async (network: SocialNetwork, url: string, label: string) => {
    haptics.tap();
    const opened = await openSocialLink(network, url);
    if (!opened) {
      Alert.alert('Couldn\'t open link', `We couldn't open this artist's ${label}.`);
    }
  };

  // STRICT event model — nothing else feeds these tabs:
  //  • The list is exactly the events this artist is linked to (event_artists).
  //  • An event is "Upcoming" until it has fully ended, then it is "Past".
  //  • The moment an artist is added to a published event it shows in Upcoming;
  //    the moment the event's end passes it moves to Past. No feed guessing.
  const events = useMemo(() => {
    const seen = new Set<string>();
    return (artistEvents ?? []).filter((e) => {
      if (!e.id || seen.has(e.id)) return false;
      seen.add(e.id);
      return true;
    });
  }, [artistEvents]);

  const now = Date.now();
  const ms = (iso?: string) => {
    if (!iso) return null;
    const t = new Date(iso).getTime();
    return Number.isNaN(t) ? null : t;
  };
  // Bucket boundary = when the event ENDS (falls back to start if no end). An event
  // happening right now stays in Upcoming; only a fully-passed event is Past. If a
  // date can't be read we keep it in Upcoming rather than silently hiding it.
  const isPast = (e: { startDate: string; endDate: string }) => {
    const end = ms(e.endDate) ?? ms(e.startDate);
    return end !== null && end < now;
  };
  const startMs = (e: { startDate: string }) => ms(e.startDate) ?? 0;

  const upcomingShows = events
    .filter((e) => !isPast(e))
    .sort((a, b) => startMs(a) - startMs(b)); // soonest first
  const pastShows = events
    .filter((e) => isPast(e))
    .sort((a, b) => startMs(b) - startMs(a)); // most recent first

  const buckets = [upcomingShows, pastShows];

  const handleShare = async () => {
    try {
      haptics.tap();
      // Resolves dynamic app scheme links matching environment (exp:// in Expo Go, reveli:// in production)
      const url = ExpoLinking.createURL(`artist/${name}`);
      await Share.share({
        message: `Check out ${name} on Revelis! Live performances, upcoming events, and past shows: ${url}`,
        url: url,
        title: `Share ${name}`,
      });
    } catch (err) {
      console.error('Share failed:', err);
    }
  };

  const goToTab = (i: number) => setTab(i);

  // Initial fetch — show a skeleton before we know the artist (the screen still
  // renders with a name-derived fallback once the query settles to null).
  if (showSkeleton) {
    return (
      <View style={styles.screen}>
        <View style={[styles.floatingNav, { top: insets.top + SPACING.sm }]}>
          <GlassBackButton onPress={() => router.back()} accessibilityLabel="Back" />
        </View>
        <ScrollView
          showsVerticalScrollIndicator={false}
          scrollEnabled={false}
          contentContainerStyle={{ paddingTop: insets.top + 64, paddingBottom: insets.bottom + SPACING.xxl }}
        >
          <ArtistDetailSkeleton />
        </ScrollView>
      </View>
    );
  }

  const role =
    genres.length > 0
      ? genres.slice(0, 3).join(' · ')
      : artist?.city
        ? `Live Performer · ${artist.city}`
        : 'Live Performer · Music & Garba';

  return (
    <View style={styles.screen}>
      {/* Floating nav */}
      <View style={[styles.floatingNav, { top: insets.top + SPACING.sm }]}>
        <GlassBackButton onPress={() => router.back()} accessibilityLabel="Back" />
        <Pressable
          style={styles.navCircle}
          onPress={handleShare}
          accessibilityRole="button"
          accessibilityLabel={`Share ${name}`}
        >
          <IconShare size={rs.ms(18)} color={COLORS.textPrimary} />
        </Pressable>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingTop: insets.top + 64, paddingBottom: insets.bottom + SPACING.xxl }}
      >
        {/* Hero — gradient-ring avatar (SVG stroke) */}
        <View style={styles.hero}>
          <View style={styles.avatarWrap}>
            <Image source={{ uri: avatar }} style={styles.avatarImg} />
            <Svg
              width={AVATAR_SIZE}
              height={AVATAR_SIZE}
              style={StyleSheet.absoluteFill}
              pointerEvents="none"
            >
              <Defs>
                <SvgGradient id="artistRing" x1="0%" y1="0%" x2="100%" y2="100%">
                  <Stop offset="0%" stopColor="#FF4FA3" />
                  <Stop offset="50%" stopColor="#A35CFF" />
                  <Stop offset="100%" stopColor="#4B54FF" />
                </SvgGradient>
              </Defs>
              <Circle
                cx={AVATAR_SIZE / 2}
                cy={AVATAR_SIZE / 2}
                r={AVATAR_R}
                stroke="url(#artistRing)"
                strokeWidth={AVATAR_STROKE}
                fill="none"
              />
            </Svg>
          </View>

          <View style={styles.nameRow}>
            <Text style={styles.name}>{name}</Text>
            {verified && (
              <View style={styles.verifiedBadge}>
                <IconCheck size={rs.ms(9)} color={COLORS.white} />
              </View>
            )}
          </View>
          <Text style={styles.role}>{role}</Text>

          {/* Stats — Events only */}
          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{events.length}</Text>
              <Text style={styles.statLabel}>Events</Text>
            </View>
          </View>
        </View>

        <View style={styles.body}>
          {/* About — omitted entirely when the backend has no bio, rather than
              leaving a heading over empty space. */}
          {bio ? (
            <>
              <Text style={styles.sectionTitle}>About</Text>
              <Text style={styles.bio}>{bio}</Text>
            </>
          ) : null}

          {/* Genres */}
          {genres.length > 0 && (
            <View style={styles.chipRow}>
              {genres.map((g) => (
                <View key={g} style={styles.chip}>
                  <Text style={styles.chipText}>{g}</Text>
                </View>
              ))}
            </View>
          )}

          {/* City */}
          {artist?.city ? (
            <View style={styles.cityRow}>
              <IconLocation size={rs.ms(13)} color={COLORS.textSecondary} />
              <Text style={styles.cityText}>{artist.city}</Text>
            </View>
          ) : null}

          {/* Social links */}
          {socials.length > 0 && (
            <View style={styles.socialList}>
              {socials.map((s) => (
                <Pressable
                  key={s.label}
                  style={styles.socialRow}
                  onPress={() => void openSocial(s.network, s.url, s.label)}
                  accessibilityRole="link"
                  accessibilityLabel={`Open ${s.label}`}
                >
                  <Text style={styles.socialLabel}>{s.label}</Text>
                  <IconChevronRight size={rs.ms(16)} color={COLORS.textSecondary} />
                </Pressable>
              ))}
            </View>
          )}

          <Divider spacing={SPACING.xl} />

          {/* Events — tabbed (Upcoming / Past) */}
          <View style={styles.tabsRow}>
            {EVENT_TABS.map((t, i) => (
              <Pressable
                key={t}
                style={styles.tabItem}
                onPress={() => goToTab(i)}
                accessibilityRole="tab"
                accessibilityState={{ selected: i === tab }}
                accessibilityLabel={t}
              >
                <Text style={[styles.tabText, i === tab && styles.tabTextActive]}>{t}</Text>
                {i === tab && <View style={styles.tabUnderline} />}
              </Pressable>
            ))}
          </View>

          {/* Render ONLY the active tab's bucket. A given event is in exactly one
              of these lists (upcoming XOR past), so the two tabs can never show the
              same event — and switching tabs always changes what's on screen. */}
          {buckets[tab].length === 0 ? (
            <Text style={styles.emptyText}>
              {eventsLoading && !artistEvents
                ? 'Loading events…'
                : tab === 0
                  ? 'No upcoming events yet.'
                  : 'No past events yet.'}
            </Text>
          ) : (
            <View style={styles.eventList}>
              {buckets[tab].map((e) => (
                <Pressable
                  key={e.id}
                  style={styles.eventRow}
                  onPress={() => router.push(`/event/${e.id}` as any)}
                  accessibilityRole="button"
                  accessibilityLabel={`Event: ${e.title}`}
                >
                  <Image source={{ uri: e.images?.[0] }} style={styles.eventThumb} />
                  <View style={styles.eventInfo}>
                    <Text style={styles.eventTitle} numberOfLines={1}>{e.title}</Text>
                    <View style={styles.eventMetaRow}>
                      <IconCalendar size={rs.ms(12)} color={COLORS.textSecondary} />
                      <Text style={styles.eventMeta} numberOfLines={1}>
                        {formatShortDate(e.startDate)}
                      </Text>
                    </View>
                    <View style={styles.eventMetaRow}>
                      <IconLocation size={rs.ms(12)} color={COLORS.textSecondary} />
                      <Text style={styles.eventMeta} numberOfLines={1}>
                        {e.venue?.name ?? 'Venue TBA'}
                      </Text>
                    </View>
                  </View>
                  <IconChevronRight size={rs.ms(16)} color={COLORS.textSecondary} />
                </Pressable>
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.appBlack,
  },
  floatingNav: {
    position: 'absolute',
    left: SCREEN_PADDING,
    right: SCREEN_PADDING,
    zIndex: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  navCircle: {
    width: rs.ms(40),
    height: rs.ms(40),
    borderRadius: rs.ms(20),
    backgroundColor: 'rgba(0,0,0,0.4)',
    borderWidth: 1,
    borderColor: COLORS.stroke,
    justifyContent: 'center',
    alignItems: 'center',
  },
  hero: {
    alignItems: 'center',
    paddingHorizontal: SCREEN_PADDING,
  },
  avatarWrap: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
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
    gap: SPACING.xs,
    marginTop: SPACING.lg,
  },
  name: {
    ...TYPOGRAPHY.title,
    color: COLORS.white,
    fontWeight: '700',
  },
  verifiedBadge: {
    width: rs.ms(16),
    height: rs.ms(16),
    borderRadius: rs.ms(8),
    backgroundColor: COLORS.electricBlue,
    justifyContent: 'center',
    alignItems: 'center',
  },
  role: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
    marginTop: rs.ms(4),
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.lg,
    marginTop: SPACING.xl,
  },
  statItem: {
    alignItems: 'center',
    minWidth: rs.ms(64),
  },
  statValue: {
    ...TYPOGRAPHY.body,
    color: COLORS.white,
    fontWeight: '700',
  },
  statLabel: {
    ...TYPOGRAPHY.caption,
    color: COLORS.mutedText,
    marginTop: rs.ms(2),
  },
  statDivider: {
    width: StyleSheet.hairlineWidth,
    height: rs.ms(28),
    backgroundColor: COLORS.stroke,
  },
  body: {
    paddingHorizontal: SCREEN_PADDING,
    marginTop: SPACING.xl,
  },
  sectionTitle: {
    ...TYPOGRAPHY.body,
    color: COLORS.textPrimary,
    fontWeight: '600',
    marginBottom: SPACING.sm,
  },
  bio: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
    lineHeight: rs.fs(22),
  },
  loaderCenter: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
    marginTop: SPACING.lg,
  },
  chip: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    borderRadius: RADIUS.full,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs + 2,
  },
  chipText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textPrimary,
    textTransform: 'capitalize',
  },
  cityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs.ms(5),
    marginTop: SPACING.lg,
  },
  cityText: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
  },
  socialList: {
    marginTop: SPACING.lg,
  },
  socialRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: SPACING.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.stroke,
  },
  socialLabel: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textPrimary,
    fontWeight: '500',
  },
  tabsRow: {
    flexDirection: 'row',
    marginHorizontal: -SCREEN_PADDING,
    marginBottom: SPACING.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.stroke,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: SPACING.sm,
  },
  tabText: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.mutedText,
    fontWeight: '500',
  },
  tabTextActive: {
    color: COLORS.neonPink,
    fontWeight: '600',
  },
  tabUnderline: {
    position: 'absolute',
    bottom: -StyleSheet.hairlineWidth,
    left: 0,
    right: 0,
    height: rs.ms(2),
    borderRadius: rs.ms(1),
    backgroundColor: COLORS.neonPink,
  },
  emptyText: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.mutedText,
    paddingVertical: SPACING.lg,
  },
  eventList: {
    gap: SPACING.md,
  },
  eventRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    backgroundColor: COLORS.glassCard,
    borderRadius: RADIUS.card,
    padding: SPACING.sm,
  },
  eventThumb: {
    width: rs.ms(56),
    height: rs.ms(56),
    borderRadius: RADIUS.card - 6,
    backgroundColor: COLORS.deepSurface,
  },
  eventInfo: {
    flex: 1,
    gap: rs.ms(3),
  },
  eventTitle: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textPrimary,
    fontWeight: '600',
  },
  eventMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs.ms(5),
  },
  eventMeta: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    flex: 1,
  },
});
