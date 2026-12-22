import React from 'react';
import { View, Image, Pressable, StyleSheet, ViewStyle } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { LinearGradient } from 'expo-linear-gradient';
import * as haptics from '@/lib/haptics';
import { COLORS, TYPOGRAPHY, SPACING, RADIUS, EFFECTS } from '@/constants/theme';
import { SCREEN_PADDING, CONTENT_WIDTH } from '@/constants/layout';
import type { Event } from '@/types';
import { IconHeart, IconHeartFilled, IconCalendar, IconLocation } from '@/components/icons';
import { useLikesStore } from '@/stores/likes.store';
import GlassCard from './GlassCard';
import * as rs from '@/lib/responsive';

type CardVariant = 'large' | 'medium' | 'small';

interface EventCardProps {
  event: Event;
  variant?: CardVariant;
  onPress?: () => void;
}

const formatPrice = (price: number): string =>
  `From ₹${price.toLocaleString('en-IN')}`;

const formatDate = (iso: string): string => {
  const d = new Date(iso);
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
};

// 1234 → "1.2k", 12000 → "12k".
const formatCount = (n: number): string =>
  n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 || n % 1000 === 0 ? 0 : 1)}k` : `${n}`;

const EventCard: React.FC<EventCardProps> = ({
  event,
  variant = 'large',
  onPress,
}) => {
  const heroImage = event.images?.[0];

  // Live like state (optimistic, shared with the detail screen).
  const liked = useLikesStore((s) => !!s.liked[event.id]);
  const countOverride = useLikesStore((s) => s.counts[event.id]);
  const toggleLike = useLikesStore((s) => s.toggle);
  const likeCount = countOverride ?? event.likeCount ?? 0;

  const onHeart = () => {
    haptics.tap();
    void toggleLike(event.id, event.likeCount ?? 0);
  };

  if (variant === 'large') {
    return (
      <GlassCard
        onPress={onPress}
        hasBorder={false}
        borderRadius={RADIUS.card}
        accessibilityLabel={`${event.title}, ${formatDate(event.startDate)}, ${event.venue.name}, ${event.matchScore}% match, ${formatPrice(event.priceFrom)}`}
        accessibilityHint="Opens event details"
      >
        <View style={styles.largeCard}>
          <Image source={{ uri: heroImage }} style={styles.largeImage} />
          <LinearGradient
            colors={['transparent', EFFECTS.overlayGradient]}
            style={styles.imageOverlay}
          />
          {event.isFeatured && (
            <View style={styles.featuredBadge}>
              <Text style={styles.featuredText}>Featured</Text>
            </View>
          )}
          <Pressable
            style={styles.heartButton}
            hitSlop={10}
            onPress={onHeart}
            accessibilityRole="button"
            accessibilityLabel={liked ? `Unlike ${event.title}` : `Like ${event.title}`}
            accessibilityState={{ selected: liked }}
          >
            {liked ? (
              <IconHeartFilled size={rs.ms(22)} color={COLORS.neonPink} />
            ) : (
              <IconHeart size={rs.ms(22)} color={COLORS.white} />
            )}
          </Pressable>
          <View style={styles.largeInfo}>
            <View style={styles.metaRow}>
              <Text style={styles.price}>{formatPrice(event.priceFrom)}</Text>
              {likeCount > 0 && (
                <View style={styles.likeStat}>
                  <IconHeartFilled size={rs.ms(12)} color={COLORS.neonPink} />
                  <Text style={styles.likeCount}>{formatCount(likeCount)}</Text>
                </View>
              )}
            </View>
            <Text style={styles.largeTitle} numberOfLines={2}>
              {event.title}
            </Text>
            <View style={styles.detailRow}>
              <IconCalendar size={rs.ms(14)} color={COLORS.textSecondary} />
              <Text style={styles.detailText}>{formatDate(event.startDate)}</Text>
              <View style={styles.detailIcon}>
                <IconLocation size={rs.ms(14)} color={COLORS.textSecondary} />
              </View>
              <Text style={[styles.detailText, { flex: 1 }]} numberOfLines={1}>
                {event.venue.name}
              </Text>
            </View>
          </View>
        </View>
      </GlassCard>
    );
  }

  if (variant === 'medium') {
    return (
      <GlassCard
        onPress={onPress}
        hasBorder={false}
        borderRadius={RADIUS.card}
        style={styles.mediumCard}
        accessibilityLabel={`${event.title}, ${formatDate(event.startDate)}, ${event.matchScore}% match, ${formatPrice(event.priceFrom)}`}
        accessibilityHint="Opens event details"
      >
        <Image source={{ uri: heroImage }} style={styles.mediumImage} />
        <View style={styles.mediumInfo}>
          <Text style={styles.mediumTitle} numberOfLines={2}>
            {event.title}
          </Text>
          <Text style={styles.detailText}>{formatDate(event.startDate)}</Text>
          <View style={styles.metaRow}>
            <Text style={styles.price}>{formatPrice(event.priceFrom)}</Text>
            {likeCount > 0 && (
              <View style={styles.likeStat}>
                <IconHeartFilled size={rs.ms(12)} color={COLORS.neonPink} />
                <Text style={styles.likeCount}>{formatCount(likeCount)}</Text>
              </View>
            )}
          </View>
        </View>
      </GlassCard>
    );
  }

  // small variant — list row
  return (
    <Pressable
      onPress={onPress}
      style={styles.smallCardContainer}
      accessibilityLabel={`${event.title}, ${formatDate(event.startDate)}, ${event.venue.name}, ${event.matchScore}% match, ${formatPrice(event.priceFrom)}`}
      accessibilityHint="Opens event details"
    >
      <View style={styles.smallCard}>
        <Image source={{ uri: heroImage }} style={styles.smallImage} />
        <View style={styles.smallInfo}>
          <Text style={styles.smallTitle} numberOfLines={1}>
            {event.title}
          </Text>
          <View style={styles.detailRow}>
            <Text style={styles.detailText}>{formatDate(event.startDate)}</Text>
            <Text style={styles.dot}>&#8226;</Text>
            <Text style={[styles.detailText, { flex: 1 }]} numberOfLines={1}>
              {event.venue.name}
            </Text>
          </View>
          <View style={styles.metaRow}>
            <Text style={styles.price}>{formatPrice(event.priceFrom)}</Text>
            {likeCount > 0 && (
              <View style={styles.likeStat}>
                <IconHeartFilled size={rs.ms(12)} color={COLORS.neonPink} />
                <Text style={styles.likeCount}>{formatCount(likeCount)}</Text>
              </View>
            )}
          </View>
        </View>
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  // Large
  largeCard: {
    height: rs.ms(260),
    overflow: 'hidden',
    borderRadius: RADIUS.card,
  },
  largeImage: {
    ...StyleSheet.absoluteFillObject,
    width: '100%',
    height: '100%',
  },
  imageOverlay: {
    ...StyleSheet.absoluteFillObject,
  },
  featuredBadge: {
    position: 'absolute',
    top: SPACING.md,
    left: SPACING.md,
    backgroundColor: COLORS.neonPink,
    borderRadius: rs.ms(10),
    paddingHorizontal: SPACING.sm,
    paddingVertical: rs.ms(2),
  },
  featuredText: {
    ...TYPOGRAPHY.label,
    color: COLORS.white,
    fontWeight: '700',
  },
  heartButton: {
    position: 'absolute',
    top: SPACING.md,
    right: SPACING.md,
    minWidth: rs.ms(44),
    minHeight: rs.ms(44),
    justifyContent: 'center',
    alignItems: 'center',
  },
  largeInfo: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: SPACING.lg,
  },
  largeTitle: {
    ...TYPOGRAPHY.title,
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.xs,
  },
  price: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  likeStat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs.ms(4),
  },
  likeCount: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  detailText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    marginLeft: rs.ms(4),
  },
  detailIcon: {
    marginLeft: SPACING.md,
  },
  dot: {
    color: COLORS.mutedText,
    marginHorizontal: SPACING.xs,
    fontSize: rs.fs(10),
  },

  // Medium
  mediumCard: {
    width: rs.ms(180),
    overflow: 'hidden',
  },
  mediumImage: {
    width: rs.ms(180),
    height: rs.ms(120),
    borderTopLeftRadius: RADIUS.card,
    borderTopRightRadius: RADIUS.card,
  },
  mediumInfo: {
    padding: SPACING.md,
    gap: SPACING.xs,
  },
  mediumTitle: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textPrimary,
    fontWeight: '600',
  },

  // Small
  smallCardContainer: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: RADIUS.card,
  },
  smallCard: {
    flexDirection: 'row',
    padding: SPACING.md,
    alignItems: 'center',
  },
  smallImage: {
    width: rs.ms(64),
    height: rs.ms(64),
    borderRadius: SPACING.md,
  },
  smallInfo: {
    flex: 1,
    marginLeft: SPACING.md,
    gap: SPACING.xs,
  },
  smallTitle: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textPrimary,
    fontWeight: '600',
  },
});

export default EventCard;
