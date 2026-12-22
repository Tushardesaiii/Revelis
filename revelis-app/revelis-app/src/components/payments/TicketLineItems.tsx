// Itemised ticket list inside the payment sheet. Pure presentation — receives
// computed line items, renders qty × unit price and a per-line total.

import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { Ticket } from 'lucide-react-native';
import { COLORS, TYPOGRAPHY, FONTS, SPACING, RADIUS } from '@/constants/theme';
import { Skeleton } from './Skeleton';
import { ticketPersonsLabel } from '@/lib/tickets';
import type { TicketLine } from './types';
import * as rs from '@/lib/responsive';

interface TicketLineItemsProps {
  items: TicketLine[];
  loading?: boolean;
  formatPrice: (n: number) => string;
}

export function TicketLineItems({ items, loading, formatPrice }: TicketLineItemsProps) {
  const count = items.reduce((s, i) => s + i.quantity, 0);

  return (
    <View>
      <View style={styles.header}>
        <Ticket size={rs.ms(16)} color={COLORS.textPrimary} />
        <Text style={styles.headerText}>Your tickets</Text>
        {!loading && count > 0 ? (
          <View style={styles.countPill}>
            <Text style={styles.countText}>{count} {count === 1 ? 'ticket' : 'tickets'}</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.card}>
        {loading ? (
          <>
            <View style={styles.line}>
              <Skeleton width="55%" height={14} />
              <Skeleton width={56} height={14} />
            </View>
            <View style={[styles.line, styles.divider]}>
              <Skeleton width="45%" height={14} />
              <Skeleton width={48} height={14} />
            </View>
          </>
        ) : items.length > 0 ? (
          items.map((item, i) => (
            <View key={item.id} style={[styles.line, i > 0 && styles.divider]}>
              <View style={styles.left}>
                <Text style={styles.name} numberOfLines={1}>{item.name}</Text>
                <Text style={styles.meta}>{formatPrice(item.unitPrice)} × {item.quantity}</Text>
                <Text style={styles.avail}>{ticketPersonsLabel(item.persons)}</Text>
              </View>
              <Text style={styles.price}>{formatPrice(item.total)}</Text>
            </View>
          ))
        ) : (
          <Text style={styles.empty}>No tickets selected</Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, marginBottom: SPACING.md },
  headerText: { fontFamily: FONTS.semiBold, fontSize: rs.fs(17), color: COLORS.textPrimary },
  countPill: {
    marginLeft: 'auto',
    backgroundColor: 'rgba(163,92,255,0.14)',
    paddingHorizontal: SPACING.sm,
    paddingVertical: rs.ms(3),
    borderRadius: RADIUS.chip,
  },
  countText: { ...TYPOGRAPHY.label, fontFamily: FONTS.medium, color: COLORS.lavender },
  card: {
    backgroundColor: COLORS.glassCard,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    borderColor: COLORS.stroke,
    padding: SPACING.lg,
  },
  line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  divider: { borderTopWidth: 1, borderTopColor: COLORS.stroke, marginTop: SPACING.md, paddingTop: SPACING.md },
  left: { flex: 1, marginRight: SPACING.md },
  name: { ...TYPOGRAPHY.body, fontFamily: FONTS.medium, fontWeight: '500', color: COLORS.textPrimary },
  meta: { ...TYPOGRAPHY.caption, color: COLORS.textSecondary, marginTop: rs.ms(2) },
  avail: { ...TYPOGRAPHY.label, fontFamily: FONTS.medium, color: COLORS.neonPink, marginTop: rs.ms(3) },
  price: { ...TYPOGRAPHY.body, fontFamily: FONTS.semiBold, fontWeight: '700', color: COLORS.textPrimary },
  empty: { ...TYPOGRAPHY.bodySmall, color: COLORS.textSecondary, textAlign: 'center' },
});

export default TicketLineItems;
