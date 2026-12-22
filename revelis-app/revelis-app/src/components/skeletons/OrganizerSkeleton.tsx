// Organizer event-row skeleton (app/organizer/[name].tsx). Mirrors `eventRow`:
// 56² thumbnail + title + two icon-meta lines + chevron, inside a glass card.

import React from 'react';
import { View, StyleSheet } from 'react-native';
import { COLORS, SPACING, RADIUS } from '@/constants/theme';
import { Skeleton } from '@/components/ui/Skeleton';
import * as rs from '@/lib/responsive';

function OrganizerEventRowSkeleton() {
  return (
    <View style={styles.row}>
      <Skeleton width={56} height={56} radius={RADIUS.card - 6} raised />
      <View style={styles.info}>
        <Skeleton width="70%" height={14} radius={6} raised />
        <Skeleton width="45%" height={11} radius={5} raised style={{ marginTop: rs.ms(8) }} />
        <Skeleton width="55%" height={11} radius={5} raised style={{ marginTop: rs.ms(6) }} />
      </View>
    </View>
  );
}

export function OrganizerEventListSkeleton({ count = 3 }: { count?: number }) {
  return (
    <View style={styles.list}>
      {Array.from({ length: count }).map((_, i) => (
        <OrganizerEventRowSkeleton key={i} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: SPACING.md },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    backgroundColor: COLORS.glassCard,
    borderRadius: RADIUS.card,
    padding: SPACING.sm,
  },
  info: { flex: 1 },
});

export default OrganizerEventListSkeleton;
