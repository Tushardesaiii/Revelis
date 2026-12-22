// Ticket-card skeleton (components/shared/TicketCard.tsx). Matches the notched
// ticket: poster zone → dashed divider → title/location → details grid →
// perforation → QR + caption + serial.

import React from 'react';
import { View, Dimensions, StyleSheet } from 'react-native';
import { SPACING } from '@/constants/theme';
import { Skeleton } from '@/components/ui/Skeleton';
import { TICKET_CARD_HEIGHT } from '@/components/shared/TicketCard';
import * as rs from '@/lib/responsive';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const DEFAULT_WIDTH = SCREEN_WIDTH * 0.74;

function GridCell() {
  return (
    <View style={styles.cell}>
      <Skeleton width="55%" height={9} radius={4} raised />
      <Skeleton width="80%" height={13} radius={6} raised style={{ marginTop: rs.ms(6) }} />
    </View>
  );
}

export function TicketCardSkeleton({ width = DEFAULT_WIDTH }: { width?: number }) {
  return (
    <View style={[styles.card, { width }]}>
      {/* Poster zone — matches TicketCard's IMAGE_H */}
      <Skeleton width="100%" height={118} radius={0} raised />

      <View style={styles.body}>
        {/* Title + location */}
        <Skeleton width="70%" height={16} radius={7} raised style={styles.titleCenter} />
        <Skeleton width="45%" height={11} radius={5} raised style={styles.locationCenter} />

        {/* 2 x 2 details grid */}
        <View style={styles.grid}>
          <GridCell />
          <GridCell />
        </View>
        <View style={[styles.grid, { marginTop: SPACING.md }]}>
          <GridCell />
          <GridCell />
        </View>

        {/* Perforation */}
        <View style={styles.stub} />

        {/* QR + caption + serial */}
        <Skeleton width={112} height={112} radius={12} raised style={styles.qr} />
        <Skeleton width={100} height={9} radius={4} raised style={{ marginTop: SPACING.md }} />
        <Skeleton width={120} height={9} radius={4} raised style={{ marginTop: rs.ms(8) }} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    height: TICKET_CARD_HEIGHT,
    borderRadius: rs.ms(24),
    overflow: 'hidden',
    backgroundColor: '#1C1C1E',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  body: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.xl,
  },
  titleCenter: {
    alignSelf: 'center',
  },
  locationCenter: {
    alignSelf: 'center',
    marginTop: rs.ms(8),
  },
  grid: {
    flexDirection: 'row',
    width: '100%',
    marginTop: SPACING.lg,
  },
  cell: {
    flex: 1,
  },
  stub: {
    width: '100%',
    height: rs.ms(1),
    marginTop: SPACING.lg,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  qr: {
    marginTop: SPACING.lg,
  },
});

export default TicketCardSkeleton;
