// Home-feed skeletons. Each one mirrors the exact footprint of the real section
// it stands in for (see app/(tabs)/home/index.tsx) so swapping skeleton → data
// causes no layout shift. Slotted individually into the home ScrollView, in the
// same order as the live sections, with the static Artists / Organizers rails
// (which never load) left rendering as-is.

import React from 'react';
import { View, Dimensions, StyleSheet } from 'react-native';
import { SPACING, RADIUS } from '@/constants/theme';
import { SCREEN_PADDING } from '@/constants/layout';
import { Skeleton, SkeletonCircle } from '@/components/ui/Skeleton';
import * as rs from '@/lib/responsive';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const FEATURED_CARD_W = SCREEN_WIDTH * 0.66;
const LANDSCAPE_CARD_W = SCREEN_WIDTH * 0.84;
const REC_CARD_W = SCREEN_WIDTH * 0.36;
const GRID_CARD_W = (SCREEN_WIDTH - SCREEN_PADDING * 2 - SPACING.md) / 2;

/** Poster + 3 stacked text lines (location · title · meta) — the shared card body. */
function PosterCardSkeleton({
  width,
  posterRadius = RADIUS.card,
}: {
  width: number;
  posterRadius?: number;
}) {
  return (
    <View style={{ width }}>
      <Skeleton width="100%" height={width * (4 / 3)} radius={posterRadius} />
      <Skeleton width="45%" height={9} radius={5} style={{ marginTop: SPACING.sm }} />
      <Skeleton width="85%" height={13} radius={6} style={{ marginTop: rs.ms(7) }} />
      <Skeleton width="55%" height={9} radius={5} style={{ marginTop: rs.ms(6) }} />
    </View>
  );
}

/** Full-bleed 16:9 hero carousel placeholder (the top "landscape" featured rail). */
export function LandscapeFeaturedSkeleton() {
  return (
    <View style={[styles.section, styles.fullBleed]}>
      <View style={styles.bleedRow}>
        <Skeleton
          width={LANDSCAPE_CARD_W}
          height={LANDSCAPE_CARD_W * (9 / 16)}
          radius={RADIUS.card}
        />
        <Skeleton
          width={LANDSCAPE_CARD_W}
          height={LANDSCAPE_CARD_W * (9 / 16)}
          radius={RADIUS.card}
        />
      </View>
    </View>
  );
}

/** "What's happening this week" story-ring rail. */
export function StoriesRailSkeleton() {
  return (
    <View style={styles.section}>
      <Skeleton width={180} height={15} radius={7} style={{ marginBottom: SPACING.md }} />
      <View style={[styles.fullBleed, styles.bleedRow]}>
        {Array.from({ length: 6 }).map((_, i) => (
          <View key={i} style={styles.storyItem}>
            <SkeletonCircle size={rs.ms(70)} />
            <Skeleton width={52} height={8} radius={4} style={{ marginTop: rs.ms(7) }} />
          </View>
        ))}
      </View>
    </View>
  );
}

/** Horizontal rail of portrait poster cards (Top in the Town / Recommended). */
export function PosterRailSkeleton({
  cardWidth = FEATURED_CARD_W,
  posterRadius = RADIUS.card,
  titleWidth = 160,
}: {
  cardWidth?: number;
  posterRadius?: number;
  titleWidth?: number;
}) {
  return (
    <View style={styles.section}>
      <Skeleton width={titleWidth} height={15} radius={7} style={{ marginBottom: SPACING.md }} />
      <View style={[styles.fullBleed, styles.bleedRow]}>
        {Array.from({ length: 3 }).map((_, i) => (
          <PosterCardSkeleton key={i} width={cardWidth} posterRadius={posterRadius} />
        ))}
      </View>
    </View>
  );
}

/** Convenience presets matching the two home rails. */
export function FeaturedRailSkeleton() {
  return <PosterRailSkeleton cardWidth={FEATURED_CARD_W} posterRadius={RADIUS.card} titleWidth={150} />;
}

export function RecommendedRailSkeleton() {
  return (
    <PosterRailSkeleton cardWidth={REC_CARD_W} posterRadius={RADIUS.card - 4} titleWidth={190} />
  );
}

/** 2-column "All Events" grid. */
export function EventGridSkeleton({ count = 4 }: { count?: number }) {
  return (
    <View style={styles.section}>
      <Skeleton width={120} height={15} radius={7} style={{ marginBottom: SPACING.md }} />
      <View style={styles.gridWrap}>
        {Array.from({ length: count }).map((_, i) => (
          <PosterCardSkeleton key={i} width={GRID_CARD_W} posterRadius={RADIUS.card - 4} />
        ))}
      </View>
    </View>
  );
}

/** Everything that loads on the home feed, in order. */
export function HomeFeedSkeleton() {
  return (
    <>
      <LandscapeFeaturedSkeleton />
      <StoriesRailSkeleton />
      <FeaturedRailSkeleton />
      <RecommendedRailSkeleton />
      <EventGridSkeleton />
    </>
  );
}

const styles = StyleSheet.create({
  section: {
    marginBottom: SPACING.xxl,
  },
  // Cancel the parent ScrollView's horizontal padding so rails run edge-to-edge,
  // then re-pad the inner row — exactly how the live rails behave.
  fullBleed: {
    marginHorizontal: -SCREEN_PADDING,
  },
  bleedRow: {
    flexDirection: 'row',
    gap: SPACING.md,
    paddingHorizontal: SCREEN_PADDING,
    paddingVertical: rs.ms(4),
  },
  storyItem: {
    width: rs.ms(72),
    alignItems: 'center',
  },
  gridWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.md,
  },
});
