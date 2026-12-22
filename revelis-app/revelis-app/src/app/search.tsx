import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, FlatList, Pressable, StyleSheet } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as haptics from '@/lib/haptics';
import { COLORS, TYPOGRAPHY, FONTS, SPACING, RADIUS, EFFECTS } from '@/constants/theme';
import { SCREEN_PADDING } from '@/constants/layout';
import {
  SearchBar,
  EventCard,
  GlassBackButton,
  BottomSheet,
} from '@/components/ui';
import {
  IconChevronDown,
  IconCheck,
} from '@/components/icons';
import { EventListSkeleton } from '@/components/skeletons';
import { useDelayedLoading } from '@/hooks/useDelayedLoading';
import { useSearchStore } from '@/stores/search.store';
import { useFeaturedEvents, useTrendingEvents, useRecommendedEvents } from '@/features/events';
import { useAuthStore } from '@/stores/auth.store';
import type { Event, SortBy } from '@/types';
import * as rs from '@/lib/responsive';

const SORT_OPTIONS = ['Relevance', 'Date', 'Price: Low', 'Price: High'];

const SORT_MAPPING: Record<string, SortBy> = {
  'Relevance': 'relevance',
  'Date': 'date',
  'Price: Low': 'price-low',
  'Price: High': 'price-high',
};

export default function SearchScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Atomic selectors. `useSearchStore()` re-rendered this screen on every
  // keystroke *and* on every unrelated auth write, because a bare store call
  // subscribes to the entire slice.
  const query = useSearchStore((s) => s.query);
  const results = useSearchStore((s) => s.results);
  const isSearching = useSearchStore((s) => s.isSearching);
  const setQuery = useSearchStore((s) => s.setQuery);
  const updateFilters = useSearchStore((s) => s.updateFilters);
  const search = useSearchStore((s) => s.search);
  const clearSearch = useSearchStore((s) => s.clearSearch);

  const user = useAuthStore((s) => s.user);
  const city = useAuthStore((s) => s.city);
  const { data: featuredEvents = [] } = useFeaturedEvents(city);
  const { data: trendingEvents = [] } = useTrendingEvents(city);
  const { data: recommendedEvents = [] } = useRecommendedEvents(city, user?.id);

  const [sortLabel, setSortLabel] = useState('Relevance');
  const [isSortVisible, setIsSortVisible] = useState(false);

  const handleSortPress = () => {
    haptics.tap();
    setIsSortVisible(true);
  };

  const applySort = (option: string) => {
    haptics.tap();
    setSortLabel(option);
    updateFilters({ sortBy: SORT_MAPPING[option] });
    setIsSortVisible(false);
    search();
  };

  // Combine all events for local filtering when search service returns empty
  const allEvents = [
    ...featuredEvents,
    ...trendingEvents,
    ...recommendedEvents,
  ].filter((e, i, arr) => arr.findIndex((x) => x.id === e.id) === i);

  const displayResults = results.length > 0 ? results : filterLocal(allEvents, query);

  // Only show skeletons on a genuine empty-handed search; if we already have
  // results (incl. local fallback), keep them visible during the refetch.
  const showSkeleton = useDelayedLoading(isSearching && displayResults.length === 0);

  useEffect(() => {
    return () => {
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
    };
  }, []);

  const handleChangeText = useCallback(
    (text: string) => {
      setQuery(text);
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
      debounceTimer.current = setTimeout(() => {
        search();
      }, 400);
    },
    [setQuery, search],
  );

  const handleEventPress = useCallback(
    (eventId: string) => {
      router.push(`/event/${eventId}` as any);
    },
    [router],
  );

  const renderEventItem = useCallback(
    ({ item }: { item: Event }) => (
      <View style={styles.eventItem}>
        <EventCard
          event={item}
          variant="small"
          onPress={() => handleEventPress(item.id)}
        />
      </View>
    ),
    [handleEventPress],
  );

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {/* ─── Navigation Row ─── */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <GlassBackButton onPress={() => router.back()} />
          <Text style={styles.headerTitle} accessibilityRole="header">Search</Text>
        </View>
      </View>

      {/* ─── Subtitle ─── */}
      <View style={styles.titleBlock}>
        <Text style={styles.headerSubtitle}>Find events, artists, venues and more.</Text>
      </View>

      {/* ─── Search Bar ──────────────────────────────────────── */}
      <View style={styles.searchRow}>
        <View style={styles.searchBarWrap}>
          <SearchBar
            value={query}
            onChangeText={handleChangeText}
            placeholder="Search events, artists, venues"
            onSubmit={search}
            onClear={clearSearch}
          />
        </View>
      </View>

      {/* ─── Results Count + Sort ────────────────────────────── */}
      <View style={styles.resultsBar}>
        <Text style={styles.resultsCount}>
          {displayResults.length} events found
        </Text>
        <Pressable
          style={styles.sortBtn}
          onPress={handleSortPress}
          accessibilityRole="button"
          accessibilityLabel={`Sort by ${sortLabel}`}
          accessibilityHint="Changes the sort order of results"
        >
          <Text style={styles.sortText}>Sort by: {sortLabel}</Text>
          <IconChevronDown size={rs.ms(14)} color={COLORS.textSecondary} />
        </Pressable>
      </View>

      {/* ─── Results List ────────────────────────────────────── */}
      <FlatList
        data={displayResults}
        keyExtractor={(item) => item.id}
        renderItem={renderEventItem}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.listContent, { paddingBottom: insets.bottom + 20 }]}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={
          showSkeleton ? (
            <EventListSkeleton count={6} />
          ) : (
            <View style={styles.emptyState}>
              <Text style={styles.emptyTitle}>
                {query ? 'No results found' : 'Start searching'}
              </Text>
              <Text style={styles.emptySub}>
                {query
                  ? 'Try different keywords or filters'
                  : 'Find events, artists, and venues near you'}
              </Text>
            </View>
          )
        }
      />

      {/* ─── Sort Bottom Sheet (shared production primitive) ─── */}
      <BottomSheet
        isVisible={isSortVisible}
        onClose={() => setIsSortVisible(false)}
        title="Sort by"
        snapPoints={[60]}
      >
        <View style={styles.sortList}>
          {SORT_OPTIONS.map((option) => {
            const isSelected = sortLabel === option;
            return (
              <Pressable
                key={option}
                style={[styles.sortRow, isSelected && styles.sortRowActive]}
                onPress={() => applySort(option)}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={`Sort by ${option}`}
              >
                <Text style={[styles.sortRowText, isSelected && styles.sortRowTextActive]}>
                  {option}
                </Text>
                {isSelected ? (
                  <View style={styles.sortCheck}>
                    <IconCheck size={rs.ms(13)} color={COLORS.appBlack} />
                  </View>
                ) : (
                  <View style={styles.sortRadio} />
                )}
              </Pressable>
            );
          })}
        </View>
      </BottomSheet>
    </View>
  );
}

function filterLocal(
  events: Event[],
  query: string,
): Event[] {
  let filtered = [...events];

  if (query.length > 0) {
    const q = query.toLowerCase();
    filtered = filtered.filter(
      (e) =>
        e.title.toLowerCase().includes(q) ||
        e.venue.name.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q) ||
        e.artistLineup.some((a) => a.toLowerCase().includes(q)),
    );
  }

  return filtered;
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.appBlack,
  },

  // ─── Header ───────────────────────────────────────────────
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.md,
    height: rs.ms(56),
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  titleBlock: {
    paddingHorizontal: SCREEN_PADDING,
    marginBottom: SPACING.lg,
  },
  headerTitle: {
    fontFamily: FONTS.semiBold,
    fontSize: rs.fs(22),
    lineHeight: rs.fs(28),
    color: COLORS.textPrimary,
  },
  headerSubtitle: {
    fontFamily: FONTS.regular,
    fontSize: rs.fs(14),
    color: COLORS.textSecondary,
    marginTop: rs.ms(4),
  },
  mapBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
    height: rs.ms(36),
    borderRadius: rs.ms(18),
    borderWidth: 1,
    borderColor: COLORS.stroke,
    paddingHorizontal: SPACING.md,
  },
  mapBtnText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
  },

  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SCREEN_PADDING,
    gap: SPACING.sm,
    marginBottom: SPACING.md,
  },
  searchBarWrap: {
    flex: 1,
  },

  // ─── Results Bar ──────────────────────────────────────────
  resultsBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SCREEN_PADDING,
    marginBottom: SPACING.md,
  },
  resultsCount: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  sortBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs.ms(4),
  },
  sortText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
  },

  // ─── List ─────────────────────────────────────────────────
  listContent: {
    paddingHorizontal: SCREEN_PADDING,
    paddingBottom: rs.ms(40),
  },
  eventItem: {
    marginBottom: SPACING.xs,
  },
  separator: {
    height: SPACING.sm,
  },

  // ─── Empty ────────────────────────────────────────────────
  emptyState: {
    alignItems: 'center',
    paddingTop: rs.ms(80),
    gap: SPACING.sm,
  },
  emptyTitle: {
    ...TYPOGRAPHY.title,
    color: COLORS.textPrimary,
  },
  emptySub: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },

  // ─── Sort Sheet (rows inside the shared BottomSheet) ───────
  sortList: {
    gap: SPACING.sm,
  },
  sortRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: rs.ms(54),
    paddingHorizontal: SPACING.lg,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    borderColor: COLORS.stroke,
    backgroundColor: EFFECTS.glassFill,
  },
  sortRowActive: {
    borderColor: COLORS.neonPink,
    backgroundColor: 'rgba(255, 79, 163, 0.08)',
  },
  sortRowText: {
    fontFamily: FONTS.medium,
    fontSize: rs.fs(15),
    color: COLORS.textSecondary,
  },
  sortRowTextActive: {
    color: COLORS.white,
    fontFamily: FONTS.semiBold,
    fontWeight: '600',
  },
  sortCheck: {
    width: rs.ms(22),
    height: rs.ms(22),
    borderRadius: rs.ms(11),
    backgroundColor: COLORS.neonPink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sortRadio: {
    width: rs.ms(20),
    height: rs.ms(20),
    borderRadius: rs.ms(10),
    borderWidth: 1.5,
    borderColor: COLORS.brightStroke,
  },
});
