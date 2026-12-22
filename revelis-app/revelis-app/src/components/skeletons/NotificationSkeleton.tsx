// Notification-row skeleton (app/notifications.tsx). Mirrors `notifCard`:
// a 40² tinted icon circle + two stacked text lines + a short time stamp,
// inside the same glass card. Used before the notifications/trending feed loads.

import React from 'react';
import { View, StyleSheet } from 'react-native';
import { COLORS, SPACING, RADIUS } from '@/constants/theme';
import { Skeleton, SkeletonCircle } from '@/components/ui/Skeleton';
import * as rs from '@/lib/responsive';

function NotificationRowSkeleton() {
  return (
    <View style={styles.card}>
      <SkeletonCircle size={rs.ms(40)} raised style={{ marginRight: SPACING.md }} />
      <View style={styles.info}>
        <Skeleton width="65%" height={13} radius={6} raised />
        <Skeleton width="85%" height={11} radius={5} raised style={{ marginTop: rs.ms(7) }} />
      </View>
      <Skeleton width={28} height={10} radius={5} raised />
    </View>
  );
}

export function NotificationListSkeleton({ count = 6 }: { count?: number }) {
  return (
    <View>
      <Skeleton width={120} height={11} radius={5} style={styles.label} />
      {Array.from({ length: count }).map((_, i) => (
        <NotificationRowSkeleton key={i} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  label: {
    marginBottom: SPACING.md,
    marginTop: SPACING.sm,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.glassCard,
    borderWidth: 1,
    borderColor: COLORS.stroke,
    borderRadius: RADIUS.card,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    marginBottom: SPACING.sm,
  },
  info: {
    flex: 1,
    marginRight: SPACING.md,
  },
});

export default NotificationListSkeleton;
