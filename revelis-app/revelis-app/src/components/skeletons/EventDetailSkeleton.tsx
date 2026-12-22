// Full-screen event-detail skeleton (app/event/[id].tsx + EventDetailView).
// Hero image → title → meta rows → detail section cards → sticky bottom CTA bar.

import React from 'react';
import { View, StyleSheet } from 'react-native';
import { COLORS, SPACING, RADIUS } from '@/constants/theme';
import { SCREEN_PADDING, HERO_HEIGHT } from '@/constants/layout';
import { Skeleton, SkeletonCircle } from '@/components/ui/Skeleton';
import * as rs from '@/lib/responsive';

function MetaRow({ lines = 2 }: { lines?: number }) {
  return (
    <View style={styles.metaRow}>
      <SkeletonCircle size={rs.ms(26)} />
      <View style={styles.metaText}>
        <Skeleton width="55%" height={13} radius={6} />
        {lines > 1 && <Skeleton width="35%" height={11} radius={5} style={{ marginTop: rs.ms(6) }} />}
      </View>
    </View>
  );
}

function SectionCard({ rows = 2 }: { rows?: number }) {
  return (
    <View style={styles.card}>
      <Skeleton width="40%" height={14} radius={6} style={{ marginBottom: SPACING.lg }} />
      {Array.from({ length: rows }).map((_, i) => (
        <View key={i} style={[styles.entityRow, i > 0 && { marginTop: SPACING.lg }]}>
          <SkeletonCircle size={rs.ms(56)} raised />
          <View style={styles.entityText}>
            <Skeleton width="60%" height={14} radius={6} raised />
            <Skeleton width="40%" height={12} radius={5} raised style={{ marginTop: rs.ms(8) }} />
          </View>
        </View>
      ))}
    </View>
  );
}

export function EventDetailSkeleton() {
  return (
    <View style={styles.screen}>
      {/* Hero image */}
      <Skeleton width="100%" height={HERO_HEIGHT} radius={0} />

      <View style={styles.content}>
        {/* Title */}
        <Skeleton width="85%" height={24} radius={8} />
        <Skeleton width="55%" height={24} radius={8} style={{ marginTop: SPACING.sm }} />

        {/* Meta rows */}
        <View style={{ marginTop: SPACING.xl, gap: SPACING.lg }}>
          <MetaRow />
          <MetaRow />
        </View>

        {/* Detail sections */}
        <View style={{ marginTop: SPACING.xl, gap: SPACING.md }}>
          <SectionCard rows={2} />
          <SectionCard rows={1} />
        </View>
      </View>

      {/* Sticky bottom CTA bar */}
      <View style={styles.bottomBar}>
        <View style={{ flex: 1 }}>
          <Skeleton width={70} height={11} radius={5} />
          <Skeleton width={110} height={20} radius={7} style={{ marginTop: rs.ms(8) }} />
        </View>
        <Skeleton width={150} height={52} radius={RADIUS.button} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.appBlack,
  },
  content: {
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: SPACING.xl,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  metaText: {
    flex: 1,
  },
  card: {
    borderRadius: RADIUS.card,
    borderWidth: 1,
    borderColor: COLORS.stroke,
    backgroundColor: COLORS.glassCard,
    padding: SPACING.lg,
  },
  entityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  entityText: {
    flex: 1,
  },
  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: SPACING.lg,
    paddingBottom: SPACING.xxl,
    borderTopWidth: 1,
    borderTopColor: COLORS.stroke,
    backgroundColor: COLORS.appBlack,
  },
});

export default EventDetailSkeleton;
