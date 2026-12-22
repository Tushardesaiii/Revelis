// Pass-select skeletons (app/event/pass-select.tsx). A pass row is a bordered
// glass card with a name + price + a small meta line on the left and an
// add/stepper control on the right. Replaces the "Loading passes…" text.

import React from 'react';
import { View, StyleSheet } from 'react-native';
import { COLORS, SPACING, RADIUS } from '@/constants/theme';
import { Skeleton } from '@/components/ui/Skeleton';
import * as rs from '@/lib/responsive';

function PassCardSkeleton() {
  return (
    <View style={styles.card}>
      <View style={styles.info}>
        <Skeleton width="55%" height={15} radius={7} raised />
        <Skeleton width="35%" height={20} radius={8} raised style={{ marginTop: rs.ms(10) }} />
        <Skeleton width="70%" height={11} radius={5} raised style={{ marginTop: rs.ms(8) }} />
      </View>
      <Skeleton width={92} height={36} radius={RADIUS.chip} raised />
    </View>
  );
}

export function PassSelectSkeleton({ count = 3 }: { count?: number }) {
  return (
    <View>
      {Array.from({ length: count }).map((_, i) => (
        <PassCardSkeleton key={i} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.lg,
    marginBottom: SPACING.xl,
    borderWidth: 1,
    borderColor: COLORS.stroke,
    borderRadius: RADIUS.card,
    backgroundColor: COLORS.glassCard,
  },
  info: {
    flex: 1,
  },
});

export default PassSelectSkeleton;
