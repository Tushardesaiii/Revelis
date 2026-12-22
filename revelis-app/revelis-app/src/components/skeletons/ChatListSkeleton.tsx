// Chat-list skeleton (app/(tabs)/vibes/index.tsx). Mirrors a "Partner chats" /
// "Group chats" section: a short section title over a glass card holding a few
// rows of avatar + name/meta lines + a trailing chip. Prevents the "No chats
// yet" empty state from flashing while matches/groups load.

import React from 'react';
import { View, StyleSheet } from 'react-native';
import { COLORS, SPACING, RADIUS } from '@/constants/theme';
import { Skeleton, SkeletonCircle } from '@/components/ui/Skeleton';
import * as rs from '@/lib/responsive';

function ChatRowSkeleton({ divider }: { divider?: boolean }) {
  return (
    <View style={[styles.row, divider && styles.rowDivider]}>
      <SkeletonCircle size={rs.ms(44)} raised />
      <View style={styles.info}>
        <Skeleton width="55%" height={13} radius={6} raised />
        <Skeleton width="75%" height={11} radius={5} raised style={{ marginTop: rs.ms(7) }} />
      </View>
      <Skeleton width={54} height={22} radius={RADIUS.full} raised />
    </View>
  );
}

export function ChatListSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <View>
      <Skeleton width={130} height={15} radius={7} style={styles.sectionTitle} />
      <View style={styles.card}>
        {Array.from({ length: rows }).map((_, i) => (
          <ChatRowSkeleton key={i} divider={i < rows - 1} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sectionTitle: {
    marginTop: SPACING.xl,
    marginBottom: SPACING.md,
  },
  card: {
    backgroundColor: COLORS.glassCard,
    borderRadius: RADIUS.card,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.lg,
  },
  rowDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.stroke,
  },
  info: {
    flex: 1,
  },
});

export default ChatListSkeleton;
