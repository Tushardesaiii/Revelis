// Compact event/order header for the payment sheet. Presentational only — it
// receives already-formatted strings so it never reaches into event/booking
// models. Shows a skeleton while the order resolves.

import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { Image } from 'expo-image';
import { CalendarDays, MapPin } from 'lucide-react-native';
import { COLORS, TYPOGRAPHY, FONTS, SPACING, RADIUS } from '@/constants/theme';
import { Skeleton } from './Skeleton';
import * as rs from '@/lib/responsive';

interface OrderSummaryCardProps {
  image?: string;
  title: string;
  dateLabel?: string;
  timeLabel?: string;
  venueLabel?: string;
  loading?: boolean;
}

export function OrderSummaryCard({
  image,
  title,
  dateLabel,
  timeLabel,
  venueLabel,
  loading,
}: OrderSummaryCardProps) {
  if (loading) {
    return (
      <View style={styles.card}>
        <View style={styles.row}>
          <Skeleton width={76} height={76} radius={RADIUS.card - 10} />
          <View style={styles.info}>
            <Skeleton width="80%" height={16} />
            <Skeleton width="55%" height={12} style={{ marginTop: rs.ms(10) }} />
            <Skeleton width="65%" height={12} style={{ marginTop: rs.ms(8) }} />
          </View>
        </View>
      </View>
    );
  }

  const dateTime = [dateLabel, timeLabel].filter(Boolean).join(' · ');

  return (
    <View
      style={styles.card}
      accessibilityRole="summary"
      accessibilityLabel={`Order for ${title}${dateTime ? `, ${dateTime}` : ''}${venueLabel ? `, ${venueLabel}` : ''}`}
    >
      <View style={styles.row}>
        {image ? (
          <Image source={{ uri: image }} style={styles.image} contentFit="cover" transition={200} />
        ) : (
          <View style={[styles.image, styles.imageFallback]} />
        )}
        <View style={styles.info}>
          <Text style={styles.title} numberOfLines={2}>{title}</Text>
          {dateTime ? (
            <View style={styles.metaLine}>
              <CalendarDays size={rs.ms(13)} color={COLORS.textSecondary} />
              <Text style={styles.metaText} numberOfLines={1}>{dateTime}</Text>
            </View>
          ) : null}
          {venueLabel ? (
            <View style={styles.metaLine}>
              <MapPin size={rs.ms(13)} color={COLORS.textSecondary} />
              <Text style={styles.metaText} numberOfLines={1}>{venueLabel}</Text>
            </View>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.glassCard,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    borderColor: COLORS.stroke,
    padding: SPACING.md,
  },
  row: { flexDirection: 'row', gap: SPACING.md, alignItems: 'center' },
  image: { width: rs.ms(76), height: rs.ms(76), borderRadius: RADIUS.card - 10, backgroundColor: COLORS.deepSurface },
  imageFallback: { backgroundColor: 'rgba(163,92,255,0.14)' },
  info: { flex: 1, gap: rs.ms(4) },
  title: { ...TYPOGRAPHY.body, fontFamily: FONTS.semiBold, fontWeight: '700', color: COLORS.textPrimary },
  metaLine: { flexDirection: 'row', alignItems: 'center', gap: rs.ms(6) },
  metaText: { ...TYPOGRAPHY.caption, color: COLORS.textSecondary, flex: 1 },
});

export default OrderSummaryCard;
