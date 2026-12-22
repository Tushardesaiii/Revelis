// Venue-map skeleton (app/event/venue-map.tsx). Stands in for the hero title +
// event name, the search bar, and the large interactive map card while the
// event loads. Replaces the "Loading venue map…" text.

import React from 'react';
import { View, StyleSheet } from 'react-native';
import { COLORS, SPACING, RADIUS } from '@/constants/theme';
import { SCREEN_PADDING } from '@/constants/layout';
import { Skeleton } from '@/components/ui/Skeleton';

export function VenueMapSkeleton() {
  return (
    <View style={styles.container}>
      {/* Hero title + event name + address */}
      <Skeleton width={150} height={26} radius={9} />
      <Skeleton width="70%" height={16} radius={7} style={{ marginTop: SPACING.md }} />
      <Skeleton width="50%" height={12} radius={6} style={{ marginTop: SPACING.sm }} />

      {/* Search bar */}
      <Skeleton width="100%" height={50} radius={RADIUS.card} style={{ marginTop: SPACING.xl }} />

      {/* Interactive map card */}
      <Skeleton width="100%" height={320} radius={RADIUS.card} style={{ marginTop: SPACING.lg }} />

      {/* Zone chips */}
      <View style={styles.chipRow}>
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} width={84} height={32} radius={RADIUS.full} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: SPACING.lg,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
    marginTop: SPACING.lg,
  },
});

export default VenueMapSkeleton;
