import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, View, ScrollView, FlatList, Pressable, RefreshControl, StyleSheet, Dimensions, Alert, ActivityIndicator, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Defs, LinearGradient as SvgGradient, Stop, Circle } from 'react-native-svg';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS, GRADIENTS, TYPOGRAPHY, SPACING, RADIUS, EFFECTS, HOLO_SHIMMER } from '@/constants/theme';
import * as haptics from '@/lib/haptics';
import { SCREEN_PADDING, tabBarSpace } from '@/constants/layout';
import {
  MatchBadge,
  AvatarStack,
  ShimmerBorder,
  CachedImage,
} from '@/components/ui';
import {
  IconNotification,
  IconWallet,
  IconSearch,
  IconFilter,
  IconLocation,
  IconChevronDown,
  IconChevronRight,
  IconPlus,
  IconPending,
} from '@/components/icons';
import { useHomeEvents } from '@/features/events';
import { useOrganizers } from '@/features/organizers';
import { useArtists } from '@/features/artists';
import { useDelayedLoading } from '@/hooks/useDelayedLoading';
import { useMyStories } from '@/hooks/useMyStories';
import {
  LandscapeFeaturedSkeleton,
  StoriesRailSkeleton,
  RecommendedRailSkeleton,
  EventGridSkeleton,
} from '@/components/skeletons';
import { useAuthStore } from '@/stores/auth.store';
import { useLikesStore } from '@/stores/likes.store';
import { useTabBarStore } from '@/stores/tabbar.store';
import { FeedFilterSheet } from '@/components/home/FeedFilterSheet';
import {
  applyFeedFilters,
  activeFilterCount,
  DEFAULT_FEED_FILTERS,
  type FeedFilters,
} from '@/lib/feedFilters';
import { useNotificationsStore } from '@/stores/notifications.store';
import { useNotificationPrefs } from '@/stores/notificationPrefs.store';
import { useStoriesStore } from '@/stores/stories.store';
import { usePublicStories } from '@/hooks/usePublicStories';
import { useBookingStore } from '@/stores/booking.store';
import { useTabBarScroll } from '@/hooks/useTabBarScroll';
import { artistImage, resolveAvatarUri, defaultAvatarFor } from '@/services/mock/images';
import { interestLabel, categoryMatchesInterest } from '@/constants/interests';
import type { Event } from '@/types';
import * as rs from '@/lib/responsive';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
// Featured carousel card — centered, with equal peek of prev/next cards
const FEATURED_GAP = SPACING.md;
const FEATURED_CARD_W = SCREEN_WIDTH * 0.78;
const FEATURED_SIDE = (SCREEN_WIDTH - FEATURED_CARD_W) / 2;
// Landscape carousel constants
const LANDSCAPE_GAP = SPACING.md;
const LANDSCAPE_CARD_W = SCREEN_WIDTH * 0.84;
const LANDSCAPE_SIDE = (SCREEN_WIDTH - LANDSCAPE_CARD_W) / 2;
// Recommended cards — same poster UI as featured, smaller (~2.7 visible)
const REC_CARD_W = SCREEN_WIDTH * 0.42;

// The "All" tab always leads; the rest of the tabs are the user's liked
// categories from onboarding (also editable in Profile), in the order they
// were picked — see `@/constants/interests`.
const ALL_TAB = 'All';

// Artists are loaded live from the backend directory (the admin dashboard is
// the only source) — see `useArtists()` in the component below.
// Top organizers are loaded live from the backend (real DB organizers with
// published events) — see `useOrganizers()` in the component below.

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

// Story avatar with a gradient-stroked SVG ring (always a perfectly even
// circle — no rectangle-fill edge clipping like a padded-gradient ring).
const STORY_SIZE = 70;
const STORY_STROKE = 3;
const STORY_R = STORY_SIZE / 2 - STORY_STROKE / 2;
const STORY_IMG = STORY_SIZE - STORY_STROKE * 2 - 4;

function StoryRing({ uri, read }: { uri?: string; read?: boolean }) {
  if (read) {
    return (
      <View style={styles.storyRingReadContainer}>
        <CachedImage uri={uri} style={styles.storyImgReadFlat} />
      </View>
    );
  }

  return (
    <ShimmerBorder
      borderRadius={STORY_SIZE / 2}
      borderWidth={STORY_STROKE}
      innerColor={COLORS.appBlack}
      colors={HOLO_SHIMMER}
      spinDuration={4800}
      style={{ width: STORY_SIZE, height: STORY_SIZE }}
      innerStyle={styles.storyRingInner}
    >
      <CachedImage uri={uri} style={styles.storyImg} />
    </ShimmerBorder>
  );
}

// Artist / organizer avatar — same gradient-ring treatment as stories so the
// border is always a perfectly even circle (the old padded-LinearGradient ring
// clipped at the edges). Uses the gradient shimmer to match screenshots.
const ARTIST_RING_SIZE = 84;
const ARTIST_STROKE = 2.5;
const ARTIST_IMG = ARTIST_RING_SIZE - ARTIST_STROKE * 2 - 4;

function ArtistRing({ uri }: { uri?: string }) {
  return (
    <ShimmerBorder
      borderRadius={ARTIST_RING_SIZE / 2}
      borderWidth={ARTIST_STROKE}
      innerColor={COLORS.appBlack}
      colors={HOLO_SHIMMER}
      spinDuration={4800}
      style={{ width: ARTIST_RING_SIZE, height: ARTIST_RING_SIZE }}
      innerStyle={styles.artistRingInner}
    >
      <CachedImage uri={uri} style={styles.artistImg} />
    </ShimmerBorder>
  );
}

function formatTime12h(time?: string): string {
  if (!time) return '';
  const m = time.match(/^(\d{1,2}):(\d{2})/);
  if (!m) return time; // already formatted (e.g. "8:00 PM")
  let h = parseInt(m[1], 10);
  const min = m[2];
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${min} ${ampm}`;
}

function formatEventDateTime(event: Event): string {
  const d = new Date(event.startDate);
  const date = d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
  const time = formatTime12h(event.startTime);
  return time ? `${date} • ${time}` : date;
}

// Auto-scrolling, infinitely-looping featured events carousel
function FeaturedCarousel({ events, onPress }: { events: Event[]; onPress: (id: string) => void }) {
  const listRef = useRef<FlatList<Event>>(null);
  // Start on the 2nd card so a previous card peeks on the left (signals scroll)
  const START_INDEX = 1;
  const indexRef = useRef(START_INDEX);
  const STEP = FEATURED_CARD_W + FEATURED_GAP;
  const scrollX = useRef(new Animated.Value(START_INDEX * STEP)).current;

  // Duplicate the events a couple of times so the strip looks long and the
  // auto-scroll can run through everything before looping back to the start.
  const data = events.length > 1 ? [...events, ...events, ...events] : events;

  // Auto-advance via a self-chaining timeout we can pause/resume. The index is
  // always re-synced from the real scroll offset on settle, so manual touch
  // scrolling never fights the timer (which used to cause index mismatch).
  const advanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearAdvance = useCallback(() => {
    if (advanceTimer.current) {
      clearTimeout(advanceTimer.current);
      advanceTimer.current = null;
    }
  }, []);

  const scheduleAdvance = useCallback(
    (delay = 3000) => {
      if (data.length < 2) return;
      clearAdvance();
      advanceTimer.current = setTimeout(() => {
        const next = indexRef.current + 1;
        if (next > data.length - 1) {
          // End of the (repeated) strip — jump back to the start seamlessly.
          indexRef.current = START_INDEX;
          listRef.current?.scrollToOffset({ offset: START_INDEX * STEP, animated: false });
        } else {
          indexRef.current = next;
          listRef.current?.scrollToOffset({ offset: next * STEP, animated: true });
        }
        scheduleAdvance();
      }, delay);
    },
    [data.length, STEP, clearAdvance],
  );

  useEffect(() => {
    scheduleAdvance();
    return clearAdvance;
  }, [scheduleAdvance, clearAdvance]);

  // Pause auto-scroll the moment the user grabs the carousel.
  const onScrollBeginDrag = useCallback(() => clearAdvance(), [clearAdvance]);

  // Re-sync to wherever the user landed, then resume after a short idle.
  const onScrollSettle = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      indexRef.current = Math.round(e.nativeEvent.contentOffset.x / STEP);
      scheduleAdvance(4000);
    },
    [STEP, scheduleAdvance],
  );

  return (
    <Animated.FlatList
      ref={listRef}
      horizontal
      data={data}
      keyExtractor={(item, index) => `${item.id}-${index}`}
      showsHorizontalScrollIndicator={false}
      decelerationRate="fast"
      snapToInterval={STEP}
      snapToAlignment="start"
      disableIntervalMomentum
      initialScrollIndex={data.length > 1 ? START_INDEX : 0}
      getItemLayout={(_, index) => ({ length: STEP, offset: STEP * index, index })}
      scrollEventThrottle={16}
      onScroll={Animated.event(
        [{ nativeEvent: { contentOffset: { x: scrollX } } }],
        { useNativeDriver: true },
      )}
      onScrollBeginDrag={onScrollBeginDrag}
      onScrollEndDrag={onScrollSettle}
      onMomentumScrollEnd={onScrollSettle}
      contentContainerStyle={styles.featuredList}
      renderItem={({ item, index }) => {
        // Centered card stays full-size & opaque; side cards shrink and dim.
        const inputRange = [(index - 1) * STEP, index * STEP, (index + 1) * STEP];
        const scale = scrollX.interpolate({
          inputRange,
          outputRange: [0.9, 1, 0.9],
          extrapolate: 'clamp',
        });
        const opacity = scrollX.interpolate({
          inputRange,
          outputRange: [0.65, 1, 0.65],
          extrapolate: 'clamp',
        });
        return (
          <Animated.View
            style={{ width: FEATURED_CARD_W, transform: [{ scale }], opacity }}
          >
            <Pressable
              style={styles.featuredCard}
              onPress={() => onPress(item.id)}
              accessibilityRole="button"
              accessibilityLabel={`Featured: ${item.title}`}
            >
              <View style={styles.featuredPoster}>
                <CachedImage uri={item.images?.[0]} style={styles.featuredImage} />
              </View>
              <Text style={styles.featuredLocation} numberOfLines={1}>
                {item.venue?.name ?? 'Venue TBA'}
              </Text>
              <Text style={styles.featuredTitle} numberOfLines={1}>{item.title}</Text>
              <Text style={styles.featuredMetaText} numberOfLines={1}>
                {formatEventDateTime(item)}
              </Text>
            </Pressable>
          </Animated.View>
        );
      }}
    />
  );
}

// Auto-scrolling, infinitely-looping landscape featured events carousel
function LandscapeFeaturedCarousel({ events, onPress }: { events: Event[]; onPress: (id: string) => void }) {
  const listRef = useRef<FlatList<Event>>(null);
  const N = events.length;

  const data = useMemo(() => {
    if (N < 2) return events;
    return [events[N - 1], ...events, events[0]];
  }, [events, N]);

  const START_INDEX = N >= 2 ? 2 : 0;
  const indexRef = useRef(START_INDEX);
  const STEP = LANDSCAPE_CARD_W + LANDSCAPE_GAP;
  const scrollX = useRef(new Animated.Value(START_INDEX * STEP)).current;

  const advanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearAdvance = useCallback(() => {
    if (advanceTimer.current) {
      clearTimeout(advanceTimer.current);
      advanceTimer.current = null;
    }
  }, []);

  const scheduleAdvance = useCallback(
    (delay = 3500) => {
      if (N < 2) return;
      clearAdvance();
      advanceTimer.current = setTimeout(() => {
        const next = indexRef.current + 1;
        indexRef.current = next;
        listRef.current?.scrollToOffset({ offset: next * STEP, animated: true });
        scheduleAdvance();
      }, delay);
    },
    [N, STEP, clearAdvance],
  );

  useEffect(() => {
    if (N >= 2) {
      indexRef.current = START_INDEX;
      const timer = setTimeout(() => {
        listRef.current?.scrollToIndex({
          index: START_INDEX,
          animated: false,
        });
      }, 50);
      scheduleAdvance();
      return () => {
        clearTimeout(timer);
        clearAdvance();
      };
    } else {
      clearAdvance();
    }
  }, [N, scheduleAdvance, clearAdvance]);

  const onScrollBeginDrag = useCallback(() => clearAdvance(), [clearAdvance]);

  const handleScrollSettle = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (N < 2) return;

      const offsetX = e.nativeEvent.contentOffset.x;
      let currentIndex = Math.round(offsetX / STEP);

      if (currentIndex === 0) {
        currentIndex = N;
        listRef.current?.scrollToOffset({ offset: N * STEP, animated: false });
      } else if (currentIndex >= N + 1) {
        currentIndex = 1;
        listRef.current?.scrollToOffset({ offset: 1 * STEP, animated: false });
      }

      indexRef.current = currentIndex;
      scrollX.setValue(currentIndex * STEP);
      scheduleAdvance(5000);
    },
    [N, STEP, scheduleAdvance, scrollX],
  );

  return (
    <Animated.FlatList
      ref={listRef}
      horizontal
      data={data}
      keyExtractor={(item, index) => `landscape-${item.id}-${index}`}
      showsHorizontalScrollIndicator={false}
      decelerationRate="fast"
      snapToInterval={STEP}
      snapToAlignment="start"
      disableIntervalMomentum
      getItemLayout={(_, index) => ({ length: STEP, offset: STEP * index, index })}
      scrollEventThrottle={16}
      onScroll={Animated.event(
        [{ nativeEvent: { contentOffset: { x: scrollX } } }],
        { useNativeDriver: true },
      )}
      onScrollBeginDrag={onScrollBeginDrag}
      onScrollEndDrag={(e) => {
        if (e.nativeEvent.velocity?.x === 0) {
          handleScrollSettle(e);
        }
      }}
      onMomentumScrollEnd={handleScrollSettle}
      contentContainerStyle={styles.landscapeList}
      renderItem={({ item, index }) => {
        const inputRange = [(index - 1) * STEP, index * STEP, (index + 1) * STEP];
        const scale = scrollX.interpolate({
          inputRange,
          outputRange: [0.92, 1, 0.92],
          extrapolate: 'clamp',
        });
        const opacity = scrollX.interpolate({
          inputRange,
          outputRange: [0.65, 1, 0.65],
          extrapolate: 'clamp',
        });
        return (
          <Animated.View
            style={{ width: LANDSCAPE_CARD_W, transform: [{ scale }], opacity }}
          >
            <Pressable
              style={styles.landscapeCard}
              onPress={() => onPress(item.id)}
              accessibilityRole="button"
              accessibilityLabel={`Featured: ${item.title}`}
            >
              <View style={styles.landscapePoster}>
                <CachedImage uri={item.images?.[0]} style={styles.landscapeImage} />
              </View>
            </Pressable>
          </Animated.View>
        );
      }}
    />
  );
}

// Recommended card — same UI as the featured card, just smaller. Memoized so a
// horizontal rail of these doesn't re-render every card when the parent screen
// re-renders (category switch, filter change, pagination, etc.).
const RecommendedCard = React.memo(function RecommendedCard({ event, onPress }: { event: Event; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={styles.recCard}
      accessibilityRole="button"
      accessibilityLabel={`${event.title}`}
    >
      <View style={styles.recPoster}>
        <CachedImage uri={event.images?.[0]} style={styles.recImage} />
      </View>
      <Text style={styles.recLocation} numberOfLines={1}>
        {event.venue?.name ?? 'Venue TBA'}
      </Text>
      <Text style={styles.recTitle} numberOfLines={1}>{event.title}</Text>
      <Text style={styles.recMetaText} numberOfLines={1}>
        {formatEventDateTime(event)}
      </Text>
    </Pressable>
  );
});

// Auto-rotating "Trending" banner that sits above the home feed. It's a slim
// slideshow that cycles through trending event *names only* (no venue/date/price),
// cross-fading + sliding each name. Tapping opens the currently shown event.
function TrendingBanner({ events, onPress }: { events: Event[]; onPress: (id: string) => void }) {
  const [index, setIndex] = useState(0);
  // 0 = name settled in place; animates to 1 (out, up) then resets to -1 (below)
  // and back to 0 so the next name slides up into view.
  const anim = useRef(new Animated.Value(0)).current;

  // Keep the index in range if the trending list shrinks between refreshes.
  const safeIndex = events.length > 0 ? index % events.length : 0;

  useEffect(() => {
    if (events.length < 2) return;
    const timer = setInterval(() => {
      Animated.timing(anim, {
        toValue: 1,
        duration: 280,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (!finished) return;
        setIndex((i) => (i + 1) % events.length);
        anim.setValue(-1);
        Animated.timing(anim, {
          toValue: 0,
          duration: 280,
          useNativeDriver: true,
        }).start();
      });
    }, 3000);
    return () => clearInterval(timer);
  }, [events.length, anim]);

  if (events.length === 0) return null;
  const current = events[safeIndex];

  const translateY = anim.interpolate({
    inputRange: [-1, 0, 1],
    outputRange: [16, 0, -16],
  });
  const opacity = anim.interpolate({
    inputRange: [-1, 0, 1],
    outputRange: [0, 1, 0],
  });

  return (
    <Pressable
      onPress={() => onPress(current.id)}
      style={styles.trendingBanner}
      accessibilityRole="button"
      accessibilityLabel={`Trending: ${current.title}`}
    >
      <LinearGradient
        colors={GRADIENTS.primaryCta}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.trendingTag}
      >
        <Text style={styles.trendingTagText}>TRENDING</Text>
      </LinearGradient>
      <View style={styles.trendingNameWrap}>
        <Animated.Text
          style={[styles.trendingName, { opacity, transform: [{ translateY }] }]}
          numberOfLines={1}
        >
          {current.title}
        </Animated.Text>
      </View>
      <IconChevronRight size={rs.ms(18)} color={COLORS.textSecondary} />
    </Pressable>
  );
}

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const onTabScroll = useTabBarScroll();
  const [selectedCategory, setSelectedCategory] = useState(ALL_TAB);
  const [refreshing, setRefreshing] = useState(false);

  // Atomic selectors — a bare `useXStore()` subscribes the whole feed to every
  // field in that store, so an unrelated write (auth `isLoading`, a booking
  // `isProcessing` flip) re-rendered the entire home screen.
  const user = useAuthStore((s) => s.user);
  const city = useAuthStore((s) => s.city);
  const interests = useAuthStore((s) => s.interests);
  // Pull the real backend story feed into the store (powers the rail + viewer).
  usePublicStories();
  const approvedStories = useStoriesStore((s) => s.approvedStories);
  const hasUnseenStories = useStoriesStore((s) => s.hasUnseenStories);
  const bookings = useBookingStore((s) => s.bookings);
  const fetchBookings = useBookingStore((s) => s.fetchBookings);
  const {
    featuredEvents,
    recommendedEvents,
    trendingEvents,
    allEvents,
    allEventsHasMore,
    isLoading,
    isLoadingMore,
    loadMore,
    refetch,
  } = useHomeEvents(city, user?.id);

  // Real organizers (with published events) from the backend — replaces the
  // old hardcoded list.
  const { data: organizers = [] } = useOrganizers();

  // The rail is exactly the artist directory the admin dashboard manages —
  // nothing else. It used to append a hardcoded name list for any artist not
  // returned by the backend, which meant deleting an artist in the dashboard
  // did NOT remove them from the app. If the directory is empty the rail is
  // hidden rather than padded out with invented names.
  const { data: fetchedArtists = [] } = useArtists(20);
  const artistRail = useMemo(
    () =>
      fetchedArtists.map((a) => ({
        key: a.id || a.slug || a.name,
        name: a.name,
        avatar: a.photoUrl || artistImage(a.name),
        routeId: a.slug || a.id,
      })),
    [fetchedArtists],
  );

  // First-load only: once any list is cached, isLoading is false and content
  // shows instantly (background refetches never trigger the skeleton). The
  // delayed gate skips the skeleton entirely for fast/cached loads.
  const isInitialLoading =
    isLoading &&
    featuredEvents.length === 0 &&
    recommendedEvents.length === 0 &&
    trendingEvents.length === 0 &&
    allEvents.length === 0;
  const showSkeleton = useDelayedLoading(isInitialLoading);

  const unreadCount = useNotificationsStore((s) => s.unreadCount);
  const loadNotifications = useNotificationsStore((s) => s.loadNotifications);
  // Neutral fallback — greeting a signed-in user by a stranger's name (or a
  // stale placeholder) is worse than not naming them at all.
  const firstName = user?.name?.split(' ')[0] || 'there';
  const notificationCount = unreadCount;
  // Always resolve to a real image — a user with no custom/preset photo gets a
  // stable default avatar instead of a blank black circle in the story rail.
  const userAvatar = resolveAvatarUri(user?.avatar, user?.id ?? user?.phone);

  const handlePostStory = () => {
    router.push('/event/create-story');
  };

  const pool = useMemo(
    () => [...featuredEvents, ...trendingEvents, ...recommendedEvents, ...allEvents],
    [featuredEvents, trendingEvents, recommendedEvents, allEvents]
  );

  const hasPurchasedTickets = useMemo(() => {
    return bookings.some((b) => b.paymentStatus === 'completed');
  }, [bookings]);

  // Submitted stories sit with the organizer until approved, so they're absent
  // from the rail below. Surface that instead of leaving the author guessing.
  const { data: myStories } = useMyStories();
  const pendingStoryCount = useMemo(
    () => (myStories ?? []).filter((s) => s.status === 'pending').length,
    [myStories],
  );

  useEffect(() => {
    // Event lists fetch themselves via TanStack Query (keyed on city). Here we
    // only kick off non-events side effects.
    if (user?.id) {
      loadNotifications(user.id);
      fetchBookings(user.id);
    }
    // Load which events this user has liked so card hearts render filled.
    if (user?.id) void useLikesStore.getState().hydrate();
    // Keep the daily trending push pointed at the freshest top event (no-op if
    // the user hasn't enabled trending alerts).
    useNotificationPrefs.getState().syncDigest(city);
  }, [city, user?.id]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  }, [refetch]);

  // Category tabs: "All" + the user's liked categories from onboarding/Profile,
  // in the order they were picked. Falls back to whatever categories are
  // present in the loaded events for the rare account with no interests set
  // (e.g. pre-onboarding data) so the tab bar is never just "All".
  const categoryTabs = useMemo(() => {
    if (interests.length > 0) return [ALL_TAB, ...interests];
    const present = new Set<string>();
    for (const e of [...featuredEvents, ...trendingEvents, ...recommendedEvents, ...allEvents]) {
      const c = e.category?.trim();
      if (c) present.add(c);
    }
    return [ALL_TAB, ...Array.from(present).sort((a, b) => a.localeCompare(b))];
  }, [interests, featuredEvents, trendingEvents, recommendedEvents, allEvents]);

  // If the selected category disappears (e.g. after a refresh), fall back to All.
  useEffect(() => {
    if (selectedCategory !== ALL_TAB && !categoryTabs.includes(selectedCategory)) {
      setSelectedCategory(ALL_TAB);
    }
  }, [categoryTabs, selectedCategory]);

  const inSelectedCategory = useCallback(
    (e: (typeof allEvents)[number]) =>
      selectedCategory === ALL_TAB || categoryMatchesInterest(e.category ?? '', selectedCategory),
    [selectedCategory],
  );

  const featuredEvent = featuredEvents[0];
  // Recommended rail: on "All" keep the recommended→trending fallback; on a
  // specific category show that category's events (no cross-category fallback).
  const displayedRec = useMemo(() => {
    if (selectedCategory === ALL_TAB) {
      return recommendedEvents.length > 0 ? recommendedEvents : trendingEvents;
    }
    const pool = [...recommendedEvents, ...trendingEvents, ...allEvents];
    const seen = new Set<string>();
    const out: typeof pool = [];
    for (const e of pool) {
      if (inSelectedCategory(e) && !seen.has(e.id)) {
        seen.add(e.id);
        out.push(e);
      }
    }
    return out;
  }, [selectedCategory, recommendedEvents, trendingEvents, allEvents, inSelectedCategory]);

  // Main browse grid, filtered by the active category tab.
  const displayedAll = useMemo(
    () => (selectedCategory === ALL_TAB ? allEvents : allEvents.filter(inSelectedCategory)),
    [allEvents, selectedCategory, inSelectedCategory],
  );

  // In-feed filters (date / price / sort / featured) applied on top of the
  // category tab — the filter button opens a sheet instead of the search screen.
  const [feedFilters, setFeedFilters] = useState<FeedFilters>(DEFAULT_FEED_FILTERS);
  const [filterOpen, setFilterOpen] = useState(false);
  const setTabBarHidden = useTabBarStore((s) => s.setHidden);
  useEffect(() => {
    setTabBarHidden(filterOpen);
    return () => setTabBarHidden(false);
  }, [filterOpen]);

  const filtersActive = activeFilterCount(feedFilters);
  const filteredAll = useMemo(
    () => applyFeedFilters(displayedAll, feedFilters),
    [displayedAll, feedFilters],
  );
  // The "Recommended for you" rail respects the active filters too.
  const filteredRec = useMemo(
    () => applyFeedFilters(displayedRec, feedFilters),
    [displayedRec, feedFilters],
  );

  // Slideshow banners at the top of the screen. Falls back to other events if
  // featuredEvents is empty. The in-feed filters apply here too, so every feed
  // section reflects the active filter — not just the grid.
  const landscapeBannerEvents = useMemo(() => {
    const base =
      featuredEvents.length > 0 ? featuredEvents
      : allEvents.length > 0 ? allEvents.slice(0, 5)
      : recommendedEvents.length > 0 ? recommendedEvents.slice(0, 5)
      : [];
    return applyFeedFilters(base, feedFilters);
  }, [featuredEvents, allEvents, recommendedEvents, feedFilters]);

  // Names shown in the top "Trending" banner slideshow. Prefer the real trending
  // list; fall back to featured so the banner is never empty when trending is.
  const trendingBannerEvents = useMemo(() => {
    const pool = trendingEvents.length > 0 ? trendingEvents : featuredEvents;
    return pool.slice(0, 8);
  }, [trendingEvents, featuredEvents]);

  // "What's happening this week" stories — derive from approvedStories in useStoriesStore
  // Events with at least one live story, resolved against real events only —
  // a story rides on a real published event or it doesn't show at all.
  const storyEvents = useMemo(() => {
    const activeEventIds = Array.from(new Set(approvedStories.map((s) => s.eventId)));
    const allPool = [...featuredEvents, ...trendingEvents, ...recommendedEvents, ...allEvents];
    return activeEventIds
      .map((id) => allPool.find((e) => e.id === id))
      .filter((ev): ev is Event => !!ev)
      .slice(0, 8);
  }, [approvedStories, featuredEvents, trendingEvents, recommendedEvents, allEvents]);

  // Lazy-load the next page of "All Events" when the user nears the bottom of
  // the screen. Wraps the tab-bar scroll handler so both fire on one onScroll.
  const handleScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      onTabScroll(e);
      const { layoutMeasurement, contentOffset, contentSize } = e.nativeEvent;
      const distanceFromBottom =
        contentSize.height - (contentOffset.y + layoutMeasurement.height);
      if (distanceFromBottom < 600 && allEventsHasMore && !isLoadingMore) {
        loadMore();
      }
    },
    [onTabScroll, allEventsHasMore, isLoadingMore, loadMore],
  );

  const handleEventPress = (eventId: string) => {
    router.push(`/event/${eventId}` as any);
  };

  const handleSearchPress = () => {
    router.push('/search' as any);
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
        {/* ── Top Bar: Greeting + Notif + Avatar ── */}
        <View style={[styles.topBar, { paddingHorizontal: SCREEN_PADDING }]}>
          <View style={styles.topBarLeft}>
            <View style={styles.greetingWrap}>
              <Text style={styles.greeting}>
                {getGreeting()},{' '}
                <Text style={styles.greetingName}>{firstName}</Text>.
              </Text>
              <Pressable
                onPress={() => router.push('/location' as any)}
                style={styles.locationRow}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel={`Location: ${city}`}
              >
                <IconLocation size={rs.ms(13)} color={COLORS.neonPink} />
                <Text style={styles.locationText}>{city}</Text>
                <IconChevronDown size={rs.ms(13)} color={COLORS.textSecondary} />
              </Pressable>
            </View>
          </View>
          <View style={styles.topBarRight}>
            <Pressable
              onPress={() => router.push('/wallet' as any)}
              style={styles.iconButton}
              accessibilityRole="button"
              accessibilityLabel="Wallet"
            >
              <IconWallet size={rs.ms(25)} color={COLORS.textPrimary} />
            </Pressable>
            <Pressable
              onPress={() => router.push('/notifications' as any)}
              style={styles.iconButton}
              accessibilityRole="button"
              accessibilityLabel={`Notifications, ${notificationCount} unread`}
            >
              <IconNotification size={rs.ms(26)} color={COLORS.textPrimary} />
              {notificationCount > 0 && (
                <View style={styles.notifBadge}>
                  <Text style={styles.notifBadgeText} numberOfLines={1}>
                    {notificationCount > 9 ? '9+' : notificationCount}
                  </Text>
                </View>
              )}
            </Pressable>
          </View>
        </View>

        {/* ── Search Bar + Filter ── */}
        <View style={[styles.searchRow, { marginHorizontal: SCREEN_PADDING }]}>
          <Pressable
            onPress={handleSearchPress}
            style={styles.searchBar}
            accessibilityRole="search"
            accessibilityLabel="Search events, artists, venues"
          >
            <IconSearch size={rs.ms(18)} color={COLORS.mutedText} />
            <Text style={styles.searchPlaceholder}>Search events, artists, venues</Text>
          </Pressable>

          <Pressable
            onPress={() => {
              haptics.tap();
              setFilterOpen(true);
            }}
            style={styles.filterBtn}
            accessibilityRole="button"
            accessibilityLabel={filtersActive > 0 ? `Filters, ${filtersActive} active` : 'Filters'}
          >
            <IconFilter size={rs.ms(20)} color={filtersActive > 0 ? COLORS.neonPink : COLORS.textPrimary} />
            {filtersActive > 0 && (
              <View style={styles.filterBadge}>
                <Text style={styles.filterBadgeText}>{filtersActive}</Text>
              </View>
            )}
          </Pressable>
        </View>

        {/* ── Category Tabs (preferred categories first) ── */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.tabScroll}
          contentContainerStyle={styles.tabRow}
        >
          {categoryTabs.map((cat) => {
            const isActive = selectedCategory === cat;
            const label = cat === ALL_TAB ? ALL_TAB : interestLabel(cat);
            return (
              <Pressable
                key={cat}
                onPress={() => {
                  haptics.tap();
                  setSelectedCategory(cat);
                }}
                style={styles.tabItem}
                accessibilityRole="tab"
                accessibilityLabel={label}
                accessibilityState={{ selected: isActive }}
              >
                <Text style={[styles.tabLabel, isActive && styles.tabLabelActive]}>
                  {label}
                </Text>
                {isActive && <View style={styles.tabUnderline} />}
              </Pressable>
            );
          })}
        </ScrollView>

      <ScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        bounces={false}
        removeClippedSubviews
        onScroll={handleScroll}
        scrollEventThrottle={16}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: tabBarSpace(insets.bottom, 20) },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={COLORS.neonPink}
          />
        }
      >
        {/* ── Section 1: Featured Events Landscape Carousel (Landscape Banners slideshow only) ── */}
        {showSkeleton ? (
          <LandscapeFeaturedSkeleton />
        ) : landscapeBannerEvents.length > 0 ? (
          <View style={styles.landscapeSection}>
            <LandscapeFeaturedCarousel events={landscapeBannerEvents} onPress={handleEventPress} />
          </View>
        ) : null}

        {/* ── Section 2: Stories: What's Happening ── */}
        {/* Renders when there's a story to show OR the user can post one. It used
            to require `storyEvents.length > 0`, which put the Add Story button
            inside the same guard — so with no live stories the whole section was
            null, the entry point was unreachable, and nobody could post the first
            story. A rail that only appears once it's already populated can never
            populate itself. */}
        {showSkeleton ? (
          <StoriesRailSkeleton />
        ) : storyEvents.length > 0 || hasPurchasedTickets ? (
          <View style={styles.storiesSection}>
            {/* With nothing live yet the rail is just the user's own entry point,
                so "What's happening" would be describing an empty row. */}
            <Text style={styles.storiesHeading}>
              {storyEvents.length > 0 ? "What's happening this week" : 'Share your experience'}
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              bounces={false}
              style={styles.storiesScroll}
              contentContainerStyle={styles.storiesContent}
            >
              {/* Add Story Button for Logged-in User */}
              {hasPurchasedTickets && (
                <Pressable
                  onPress={handlePostStory}
                  style={styles.storyItem}
                  accessibilityRole="button"
                  accessibilityLabel={
                    pendingStoryCount > 0
                      ? `Add to your story. ${pendingStoryCount} awaiting organizer approval`
                      : 'Add to your story'
                  }
                >
                  <View style={styles.addStoryContainer}>
                    <CachedImage uri={userAvatar} style={styles.myStoryAvatar} />
                    {/* A submitted story isn't on the rail yet — it's with the
                        organizer. Without this the author just sees it missing. */}
                    {pendingStoryCount > 0 ? (
                      <View style={styles.pendingBadge}>
                        <IconPending size={rs.ms(10)} color={COLORS.white} />
                      </View>
                    ) : (
                      <View style={styles.plusBadge}>
                        <IconPlus size={rs.ms(10)} color={COLORS.white} />
                      </View>
                    )}
                  </View>
                  <Text style={styles.storyLabel} numberOfLines={2}>
                    {pendingStoryCount > 0 ? 'In review' : 'Add Story'}
                  </Text>
                </Pressable>
              )}

              {storyEvents.map((ev) => {
                const hasUnseen = hasUnseenStories(ev.id);
                const read = !hasUnseen;
                return (
                  <Pressable
                    key={ev.id}
                    onPress={() => router.push(`/event/stories?eventId=${ev.id}` as any)}
                    style={styles.storyItem}
                    accessibilityRole="button"
                    accessibilityLabel={`Story: ${ev.title}${read ? ', seen' : ''}`}
                  >
                    <StoryRing uri={ev.images?.[0]} read={read} />
                    <Text
                      style={[styles.storyLabel, !read && styles.storyLabelUnread]}
                      numberOfLines={2}
                    >
                      {ev.title}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        ) : null}

        {/* ── Section 3: Recommended for you (hidden when the filter empties it) ── */}
        {showSkeleton ? (
          <RecommendedRailSkeleton />
        ) : filteredRec.length > 0 ? (
          <View style={styles.section}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>Recommended for you</Text>
              <Pressable onPress={() => router.push('/search' as any)}>
                <Text style={styles.seeAll}>See all</Text>
              </Pressable>
            </View>
            <FlatList
              horizontal
              data={filteredRec}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => (
                <RecommendedCard
                  event={item}
                  onPress={() => handleEventPress(item.id)}
                />
              )}
              showsHorizontalScrollIndicator={false}
              style={styles.recScroll}
              contentContainerStyle={styles.recList}
              ItemSeparatorComponent={() => <View style={{ width: SPACING.md }} />}
            />
          </View>
        ) : null}

        {/* ── Section 4: Artists ── */}
        {artistRail.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Artists</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              bounces={false}
              style={styles.artistScroll}
              contentContainerStyle={styles.artistContent}
            >
              {artistRail.map((artist) => (
                <Pressable
                  key={artist.key}
                  style={styles.artistItem}
                  onPress={() => router.push(`/artist/${encodeURIComponent(artist.routeId)}` as any)}
                  accessibilityRole="button"
                  accessibilityLabel={`Artist: ${artist.name}`}
                >
                  <ArtistRing uri={artist.avatar} />
                  <Text style={styles.artistName} numberOfLines={1}>{artist.name}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        )}

        {/* ── Section 5: Top organizers ── */}
        {organizers.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Top organizers</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              bounces={false}
              style={styles.artistScroll}
              contentContainerStyle={styles.artistContent}
            >
              {organizers.map((org) => (
                <Pressable
                  key={org.id}
                  style={styles.artistItem}
                  onPress={() => router.push(`/organizer/${encodeURIComponent(org.slug ?? org.id)}` as any)}
                  accessibilityRole="button"
                  accessibilityLabel={`Organizer: ${org.name}`}
                >
                  <ArtistRing uri={org.logoUrl || defaultAvatarFor(org.name)} />
                  <Text style={styles.artistName} numberOfLines={1}>{org.name}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        )}

        {/* ── Section 6: All Events (2-column grid), filtered by the active category ── */}
        {showSkeleton && allEvents.length === 0 && <EventGridSkeleton count={4} />}
        {allEvents.length > 0 && (
          <View style={[styles.section, styles.allEventsSection]}>
            <Text style={styles.sectionTitle}>
              {selectedCategory === ALL_TAB ? 'All Events' : interestLabel(selectedCategory)}
            </Text>
            {filteredAll.length === 0 ? (
              <Text style={styles.categoryEmpty}>
                {filtersActive > 0
                  ? 'No events match your filters. Try adjusting them.'
                  : `No ${interestLabel(selectedCategory)} events yet. Try another category.`}
              </Text>
            ) : (
            <View style={styles.gridWrap}>
              {filteredAll.map((item) => (
                <Pressable
                  key={item.id}
                  style={styles.gridCard}
                  onPress={() => handleEventPress(item.id)}
                  accessibilityRole="button"
                  accessibilityLabel={`Event: ${item.title}`}
                >
                  <View style={styles.gridPoster}>
                    <CachedImage uri={item.images?.[0]} style={styles.gridImage} />
                  </View>
                  <Text style={styles.gridLocation} numberOfLines={1}>
                    {item.venue?.name ?? 'Venue TBA'}
                  </Text>
                  <Text style={styles.gridTitle} numberOfLines={1}>{item.title}</Text>
                  <Text style={styles.gridMetaText} numberOfLines={1}>
                    {formatEventDateTime(item)}
                  </Text>
                </Pressable>
              ))}
            </View>
            )}

            {/* Lazy-loading footer — shown while the next page is fetched */}
            {isLoadingMore && (
              <View style={styles.loadMoreFooter}>
                <ActivityIndicator color={COLORS.neonPink} />
              </View>
            )}
            {!allEventsHasMore && allEvents.length > 0 && (
              <Text style={styles.endOfListText}>You&apos;re all caught up</Text>
            )}
          </View>
        )}
      </ScrollView>

      <FeedFilterSheet
        visible={filterOpen}
        filters={feedFilters}
        onClose={() => setFilterOpen(false)}
        onApply={(next) => {
          setFeedFilters(next);
          setFilterOpen(false);
        }}
      />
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

  // ── Top Bar ──
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: SPACING.md,
    marginBottom: SPACING.lg,
  },
  topBarLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: SPACING.sm,
  },
  greetingWrap: {
    flex: 1,
  },
  greeting: {
    ...TYPOGRAPHY.body,
    color: '#FFFFFF',
    fontWeight: '400',
  },
  greetingName: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs.ms(3),
    marginTop: rs.ms(2),
  },
  locationText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  topBarRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  iconButton: {
    width: rs.ms(40),
    height: rs.ms(40),
    justifyContent: 'center',
    alignItems: 'center',
  },
  // Numeric unread badge — a rounded pill that grows for "9+" but stays a circle
  // for single digits. Positioned over the top-right of the bell.
  notifBadge: {
    position: 'absolute',
    top: rs.ms(2),
    right: rs.ms(2),
    minWidth: rs.ms(17),
    height: rs.ms(17),
    borderRadius: rs.ms(8.5),
    paddingHorizontal: rs.ms(4),
    backgroundColor: COLORS.neonPink,
    borderWidth: 1.5,
    borderColor: COLORS.appBlack,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifBadgeText: {
    color: COLORS.white,
    fontSize: rs.fs(10),
    lineHeight: rs.fs(12),
    fontWeight: '800',
    textAlign: 'center',
  },
  avatarRing: {
    width: rs.ms(32),
    height: rs.ms(32),
    borderRadius: rs.ms(16),
    padding: rs.ms(1.5),
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInner: {
    width: '100%',
    height: '100%',
    borderRadius: rs.ms(14.5),
    overflow: 'hidden',
    backgroundColor: COLORS.appBlack,
  },
  avatarImage: {
    width: '100%',
    height: '100%',
    borderRadius: rs.ms(14.5),
  },

  // ── Search Bar + Filter ──
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    marginBottom: SPACING.lg,
  },
  searchBar: {
    flex: 1,
    height: rs.ms(52),
    borderRadius: rs.ms(14),
    backgroundColor: '#0D0D0F',
    borderWidth: 1,
    borderColor: 'rgba(70,70,82,1)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: rs.ms(14),
    paddingTop: rs.ms(2),
  },
  searchPlaceholder: {
    fontFamily: TYPOGRAPHY.bodySmall.fontFamily,
    fontSize: TYPOGRAPHY.bodySmall.fontSize,
    fontWeight: TYPOGRAPHY.bodySmall.fontWeight,
    color: COLORS.mutedText,
    marginLeft: SPACING.sm,
  },
  filterBtn: {
    width: rs.ms(52),
    height: rs.ms(52),
    borderRadius: rs.ms(14),
    backgroundColor: '#0D0D0F',
    borderWidth: 1,
    borderColor: 'rgba(70,70,82,1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterBadge: {
    position: 'absolute',
    top: rs.ms(6),
    right: rs.ms(6),
    minWidth: rs.ms(16),
    height: rs.ms(16),
    borderRadius: rs.ms(8),
    paddingHorizontal: rs.ms(4),
    backgroundColor: COLORS.neonPink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterBadgeText: {
    ...TYPOGRAPHY.label,
    fontSize: rs.fs(10),
    lineHeight: rs.fs(14),
    fontWeight: '700',
    color: COLORS.white,
  },

  // ── Category Tabs ──
  tabScroll: {
    flexGrow: 0,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.stroke,
    marginBottom: SPACING.lg,
  },
  tabRow: {
    flexDirection: 'row',
    gap: SPACING.xl,
    paddingHorizontal: SCREEN_PADDING,
  },
  tabItem: {
    paddingBottom: SPACING.sm,
    alignItems: 'center',
  },
  tabLabel: {
    ...TYPOGRAPHY.bodySmall,
    fontSize: rs.fs(16),
    fontWeight: '500',
    color: COLORS.textSecondary,
  },
  tabLabelActive: {
    color: COLORS.textPrimary,
    fontWeight: '600',
  },
  tabUnderline: {
    position: 'absolute',
    bottom: rs.ms(-1),
    height: rs.ms(2),
    left: 0,
    right: 0,
    borderRadius: rs.ms(1),
    backgroundColor: COLORS.neonPink,
  },

  // ── Trending Banner ──
  trendingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    height: rs.ms(44),
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.card - 2,
    backgroundColor: COLORS.glassCard,
    borderWidth: 1,
    borderColor: COLORS.stroke,
    marginBottom: SPACING.lg,
    overflow: 'hidden',
  },
  trendingTag: {
    borderRadius: rs.ms(6),
    paddingHorizontal: rs.ms(8),
    paddingVertical: rs.ms(3),
  },
  trendingTagText: {
    ...TYPOGRAPHY.label,
    color: COLORS.white,
    fontSize: rs.fs(10),
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  trendingNameWrap: {
    flex: 1,
    height: '100%',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  trendingName: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textPrimary,
    fontWeight: '600',
  },

  // ── Stories ──
  storiesSection: {
    marginBottom: SPACING.xl,
  },
  storiesHeading: {
    ...TYPOGRAPHY.body,
    color: COLORS.textPrimary,
    fontWeight: '600',
    marginBottom: SPACING.md,
  },
  storiesScroll: {
    marginHorizontal: -SCREEN_PADDING,
  },
  storiesContent: {
    paddingHorizontal: SCREEN_PADDING,
    paddingVertical: rs.ms(4),
    gap: SPACING.lg,
  },
  storyItem: {
    width: rs.ms(72),
    alignItems: 'center',
    gap: rs.ms(6),
  },
  storyRingInner: {
    width: STORY_SIZE - STORY_STROKE * 2,
    height: STORY_SIZE - STORY_STROKE * 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  storyImg: {
    width: STORY_IMG,
    height: STORY_IMG,
    borderRadius: STORY_IMG / 2,
    backgroundColor: COLORS.glassCard,
  },
  storyImgRead: {
    opacity: 0.6,
  },
  storyRingReadContainer: {
    width: STORY_SIZE,
    height: STORY_SIZE,
    borderRadius: STORY_SIZE / 2,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.appBlack,
  },
  storyImgReadFlat: {
    width: STORY_SIZE - 6,
    height: STORY_SIZE - 6,
    borderRadius: (STORY_SIZE - 6) / 2,
    backgroundColor: COLORS.glassCard,
    opacity: 0.6,
  },
  storyLabel: {
    ...TYPOGRAPHY.caption,
    fontSize: rs.fs(11),
    color: COLORS.mutedText,
    textAlign: 'center',
  },
  storyLabelUnread: {
    color: COLORS.white,
    fontWeight: '500',
  },
  addStoryContainer: {
    width: STORY_SIZE,
    height: STORY_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  myStoryAvatar: {
    width: STORY_IMG,
    height: STORY_IMG,
    borderRadius: STORY_IMG / 2,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  plusBadge: {
    position: 'absolute',
    bottom: rs.ms(2),
    right: rs.ms(2),
    width: rs.ms(20),
    height: rs.ms(20),
    borderRadius: rs.ms(10),
    backgroundColor: COLORS.neonPink,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: COLORS.appBlack,
  },
  // Same footprint as plusBadge, amber to read as "waiting" rather than "act".
  pendingBadge: {
    position: 'absolute',
    bottom: rs.ms(2),
    right: rs.ms(2),
    width: rs.ms(20),
    height: rs.ms(20),
    borderRadius: rs.ms(10),
    backgroundColor: COLORS.warning,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: COLORS.appBlack,
  },

  // ── Sections ──
  section: {
    marginBottom: SPACING.xxl,
  },

  // ── Artists ──
  artistScroll: {
    marginHorizontal: -SCREEN_PADDING,
    marginTop: SPACING.md,
  },
  artistContent: {
    paddingHorizontal: SCREEN_PADDING,
    // Breathing room so the gradient ring isn't clipped by the scroll bounds.
    paddingVertical: rs.ms(6),
    gap: SPACING.lg,
  },
  artistItem: {
    width: rs.ms(84),
    alignItems: 'center',
    gap: rs.ms(8),
  },
  artistRing: {
    width: rs.ms(84),
    height: rs.ms(84),
    borderRadius: rs.ms(42),
    padding: rs.ms(2.5),
    alignItems: 'center',
    justifyContent: 'center',
  },
  artistRingInner: {
    width: ARTIST_RING_SIZE - ARTIST_STROKE * 2,
    height: ARTIST_RING_SIZE - ARTIST_STROKE * 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  artistImg: {
    width: ARTIST_IMG,
    height: ARTIST_IMG,
    borderRadius: ARTIST_IMG / 2,
    backgroundColor: COLORS.glassCard,
  },
  artistName: {
    ...TYPOGRAPHY.caption,
    fontSize: rs.fs(12),
    color: COLORS.textPrimary,
    fontWeight: '500',
    textAlign: 'center',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.lg,
  },
  sectionTitle: {
    ...TYPOGRAPHY.body,
    color: COLORS.textPrimary,
    fontWeight: '600',
    marginBottom: SPACING.md,
  },
  seeAll: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
  },

  // ── Landscape Featured Carousel ──
  landscapeSection: {
    marginBottom: SPACING.xxl,
    marginHorizontal: -SCREEN_PADDING,
  },
  landscapeSectionTitle: {
    paddingHorizontal: SCREEN_PADDING,
    marginBottom: SPACING.md,
  },
  landscapeList: {
    paddingTop: SPACING.xs,
    paddingHorizontal: LANDSCAPE_SIDE,
    gap: LANDSCAPE_GAP,
  },
  landscapeCard: {
    width: LANDSCAPE_CARD_W,
    paddingHorizontal: SPACING.xs,
  },
  landscapePoster: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: rs.ms(28),
    overflow: 'hidden',
    backgroundColor: COLORS.glassCard,
    position: 'relative',
  },
  landscapeImage: {
    width: '100%',
    height: '100%',
    position: 'absolute',
  },
  landscapeOverlay: {
    ...StyleSheet.absoluteFillObject,
  },
  landscapeContent: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: SPACING.md,
    justifyContent: 'flex-end',
  },
  landscapeTag: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255, 79, 163, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(255, 79, 163, 0.35)',
    borderRadius: rs.ms(6),
    paddingHorizontal: rs.ms(8),
    paddingVertical: rs.ms(2),
    marginBottom: SPACING.xs,
  },
  landscapeTagText: {
    ...TYPOGRAPHY.label,
    color: COLORS.neonPink,
    fontSize: rs.fs(9),
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  landscapeTitle: {
    ...TYPOGRAPHY.body,
    fontSize: rs.fs(18),
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: rs.ms(4),
  },
  landscapeMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  landscapeVenue: {
    ...TYPOGRAPHY.caption,
    color: COLORS.neonPink,
    fontWeight: '600',
    fontSize: rs.fs(12),
  },
  landscapeDot: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    marginHorizontal: rs.ms(4),
    fontSize: rs.fs(12),
  },
  landscapeDate: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    fontSize: rs.fs(12),
  },

  // ── Featured Carousel ──
  featuredSection: {
    marginBottom: SPACING.xxl,
    // Break out of the parent's horizontal padding so the carousel is full-bleed
    marginHorizontal: -SCREEN_PADDING,
  },
  featuredSectionTitle: {
    paddingHorizontal: SCREEN_PADDING,
    marginBottom: SPACING.md,
  },
  featuredList: {
    paddingTop: SPACING.xs,
    paddingHorizontal: FEATURED_SIDE,
    gap: FEATURED_GAP,
  },
  featuredCard: {
    width: FEATURED_CARD_W,
    paddingHorizontal: SPACING.xs,
  },
  featuredPoster: {
    width: '100%',
    aspectRatio: 3 / 4,
    borderRadius: RADIUS.card,
    overflow: 'hidden',
    backgroundColor: COLORS.glassCard,
    marginBottom: SPACING.sm,
  },
  featuredImage: {
    width: '100%',
    height: '100%',
  },
  featuredLocation: {
    ...TYPOGRAPHY.caption,
    color: COLORS.neonPink,
    fontWeight: '600',
    marginBottom: rs.ms(2),
  },
  featuredTitle: {
    ...TYPOGRAPHY.body,
    color: COLORS.textPrimary,
    fontWeight: '600',
    marginBottom: rs.ms(3),
  },
  featuredMetaText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
  },

  // ── Recommended Cards (same UI as featured, smaller) ──
  recScroll: {
    // Break out of the screen padding so the row scrolls edge-to-edge,
    // while recList re-adds the left inset so the first card aligns with the title.
    marginHorizontal: -SCREEN_PADDING,
  },
  recList: {
    paddingHorizontal: SCREEN_PADDING,
  },
  recCard: {
    width: REC_CARD_W,
  },
  recPoster: {
    width: '100%',
    aspectRatio: 3 / 4,
    borderRadius: RADIUS.card - 4,
    overflow: 'hidden',
    backgroundColor: COLORS.glassCard,
    marginBottom: SPACING.sm,
  },
  recImage: {
    width: '100%',
    height: '100%',
  },
  recLocation: {
    ...TYPOGRAPHY.caption,
    fontSize: rs.fs(11),
    color: COLORS.neonPink,
    fontWeight: '600',
    marginBottom: rs.ms(2),
  },
  recTitle: {
    ...TYPOGRAPHY.bodySmall,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: rs.ms(2),
  },
  recMetaText: {
    ...TYPOGRAPHY.caption,
    fontSize: rs.fs(11),
    color: COLORS.textSecondary,
  },

  // ── All Events Grid (2 columns, equal width) ──
  allEventsSection: {
    marginBottom: SPACING.xxxl,
  },
  categoryEmpty: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.mutedText,
    paddingVertical: SPACING.lg,
  },
  gridWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.md,
  },
  gridCard: {
    width: (SCREEN_WIDTH - SCREEN_PADDING * 2 - SPACING.md) / 2,
    marginBottom: SPACING.lg,
  },
  gridPoster: {
    width: '100%',
    aspectRatio: 3 / 4,
    borderRadius: RADIUS.card - 4,
    overflow: 'hidden',
    backgroundColor: COLORS.glassCard,
    marginBottom: SPACING.sm,
  },
  gridImage: {
    width: '100%',
    height: '100%',
  },
  gridLocation: {
    ...TYPOGRAPHY.caption,
    fontSize: rs.fs(11),
    color: COLORS.neonPink,
    fontWeight: '600',
    marginBottom: rs.ms(2),
  },
  gridTitle: {
    ...TYPOGRAPHY.bodySmall,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: rs.ms(2),
  },
  gridMetaText: {
    ...TYPOGRAPHY.caption,
    fontSize: rs.fs(11),
    color: COLORS.textSecondary,
  },
  loadMoreFooter: {
    paddingVertical: SPACING.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  endOfListText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.mutedText,
    textAlign: 'center',
    paddingVertical: SPACING.lg,
  },

  // ── AI Promo Card ──
  aiCard: {
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  aiLeft: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.md,
  },
  aiIcon: {
    width: rs.ms(40),
    height: rs.ms(40),
    borderRadius: rs.ms(20),
    justifyContent: 'center',
    alignItems: 'center',
  },
  aiTextWrap: {
    flex: 1,
  },
  aiTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    marginBottom: rs.ms(4),
  },
  aiTitle: {
    ...TYPOGRAPHY.body,
    color: COLORS.textPrimary,
    fontWeight: '600',
  },
  aiBadge: {
    borderRadius: rs.ms(6),
    paddingHorizontal: rs.ms(6),
    paddingVertical: rs.ms(2),
  },
  aiBadgeText: {
    fontSize: rs.fs(9),
    fontWeight: '600',
    color: COLORS.white,
  },
  aiBody: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    lineHeight: rs.fs(18),
  },
});
