// Skeleton mirrors of EventCard's three variants (components/ui/EventCard.tsx).
// Same dimensions, radii and internal layout so a list of these collapses into
// the real cards with zero shift.

import React from 'react';
import { View, StyleSheet } from 'react-native';
import { SPACING, RADIUS } from '@/constants/theme';
import { Skeleton } from '@/components/ui/Skeleton';
import * as rs from '@/lib/responsive';

type Variant = 'large' | 'medium' | 'small';

export function EventCardSkeleton({ variant = 'small' }: { variant?: Variant }) {
  if (variant === 'large') {
    return (
      <View style={styles.large}>
        <Skeleton width="100%" height="100%" radius={RADIUS.card} />
        <View style={styles.largeInfo}>
          <Skeleton width="70%" height={20} radius={7} />
          <Skeleton width="45%" height={12} radius={6} style={{ marginTop: SPACING.sm }} />
        </View>
      </View>
    );
  }

  if (variant === 'medium') {
    return (
      <View style={styles.medium}>
        <Skeleton width="100%" height={120} radius={RADIUS.card} />
        <View style={styles.mediumInfo}>
          <Skeleton width="40%" height={10} radius={5} />
          <Skeleton width="90%" height={13} radius={6} style={{ marginTop: rs.ms(7) }} />
          <Skeleton width="55%" height={10} radius={5} style={{ marginTop: rs.ms(7) }} />
        </View>
      </View>
    );
  }

  // small — horizontal list row
  return (
    <View style={styles.small}>
      <Skeleton width={64} height={64} radius={12} raised />
      <View style={styles.smallInfo}>
        <Skeleton width="80%" height={14} radius={6} raised />
        <Skeleton width="60%" height={11} radius={5} raised style={{ marginTop: SPACING.sm }} />
        <Skeleton width="40%" height={11} radius={5} raised style={{ marginTop: rs.ms(7) }} />
      </View>
    </View>
  );
}

/** A vertical list of small event-card skeletons (search / organizer results). */
export function EventListSkeleton({ count = 6 }: { count?: number }) {
  return (
    <View style={{ gap: SPACING.sm }}>
      {Array.from({ length: count }).map((_, i) => (
        <EventCardSkeleton key={i} variant="small" />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  large: {
    height: rs.ms(260),
    borderRadius: RADIUS.card,
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  largeInfo: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: SPACING.lg,
  },
  medium: {
    width: rs.ms(180),
    borderRadius: RADIUS.card,
    overflow: 'hidden',
  },
  mediumInfo: {
    padding: SPACING.md,
  },
  small: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SPACING.md,
    borderRadius: RADIUS.card,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  smallInfo: {
    flex: 1,
    marginLeft: SPACING.md,
  },
});

export default EventCardSkeleton;
