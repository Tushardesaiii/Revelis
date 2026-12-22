// Artist detail skeleton (app/artist/[name].tsx). Mirrors the hero (gradient-ring
// avatar + name + role + Likes/Events stats), the About block, and a couple of
// event rows so the loading → loaded swap causes no layout shift.

import React from 'react';
import { View, StyleSheet } from 'react-native';
import { COLORS, SPACING, RADIUS } from '@/constants/theme';
import { SCREEN_PADDING } from '@/constants/layout';
import { Skeleton, SkeletonCircle } from '@/components/ui/Skeleton';
import * as rs from '@/lib/responsive';

const AVATAR_SIZE = 124;

function ArtistEventRowSkeleton() {
  return (
    <View style={styles.eventRow}>
      <Skeleton width={56} height={56} radius={RADIUS.card - 6} raised />
      <View style={styles.eventInfo}>
        <Skeleton width="70%" height={13} radius={6} raised />
        <Skeleton width="45%" height={11} radius={5} raised style={{ marginTop: rs.ms(8) }} />
        <Skeleton width="55%" height={11} radius={5} raised style={{ marginTop: rs.ms(6) }} />
      </View>
    </View>
  );
}

export function ArtistDetailSkeleton() {
  return (
    <View style={styles.container}>
      {/* Hero */}
      <View style={styles.hero}>
        <SkeletonCircle size={AVATAR_SIZE} />
        <Skeleton width={160} height={20} radius={8} style={{ marginTop: SPACING.lg }} />
        <Skeleton width={200} height={12} radius={6} style={{ marginTop: SPACING.sm }} />

        {/* Likes · Events stats */}
        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <Skeleton width={44} height={16} radius={7} />
            <Skeleton width={32} height={10} radius={5} style={{ marginTop: rs.ms(6) }} />
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Skeleton width={44} height={16} radius={7} />
            <Skeleton width={40} height={10} radius={5} style={{ marginTop: rs.ms(6) }} />
          </View>
        </View>
      </View>

      {/* About */}
      <View style={styles.body}>
        <Skeleton width={90} height={15} radius={7} style={{ marginBottom: SPACING.md }} />
        <Skeleton width="100%" height={11} radius={5} />
        <Skeleton width="95%" height={11} radius={5} style={{ marginTop: rs.ms(8) }} />
        <Skeleton width="60%" height={11} radius={5} style={{ marginTop: rs.ms(8) }} />

        {/* Tabs bar */}
        <View style={styles.tabsRow}>
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} width={64} height={12} radius={6} />
          ))}
        </View>

        {/* Event rows */}
        <View style={styles.eventList}>
          <ArtistEventRowSkeleton />
          <ArtistEventRowSkeleton />
          <ArtistEventRowSkeleton />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.appBlack,
  },
  hero: {
    alignItems: 'center',
    paddingHorizontal: SCREEN_PADDING,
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
  statDivider: {
    width: StyleSheet.hairlineWidth,
    height: rs.ms(28),
    backgroundColor: COLORS.stroke,
  },
  body: {
    paddingHorizontal: SCREEN_PADDING,
    marginTop: SPACING.xl,
  },
  tabsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: SPACING.xl,
    marginBottom: SPACING.lg,
    paddingBottom: SPACING.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.stroke,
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
  eventInfo: {
    flex: 1,
  },
});

export default ArtistDetailSkeleton;
