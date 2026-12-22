import React, { useEffect } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Text } from '@/components/ui/AppText';
import Animated, {
  Extrapolation,
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { Check, MapPin, type LucideIcon } from 'lucide-react-native';
import {
  CARD_HEIGHT,
  CARD_PADDING,
  CARD_RADIUS,
  CARD_WIDTH,
  FONT,
  ICON_CIRCLE,
  ICON_SIZE,
  PALETTE,
} from './layout';
import * as rs from '@/lib/responsive';

export interface CityCardProps {
  name: string;
  state: string;
  selected: boolean;
  onPress: (name: string) => void;
  // Per-city glyph (falls back to a pin so the card is safe without one).
  icon?: LucideIcon;
}

// A single city tile. Selection & press are driven by Reanimated shared values so
// colours/scale/shadow animate on the UI thread and NOTHING around the card moves.
function CityCardComponent({ name, state, selected, onPress, icon: Icon = MapPin }: CityCardProps) {
  const pressed = useSharedValue(0);
  const active = useSharedValue(selected ? 1 : 0);

  useEffect(() => {
    // Smooth, non-bouncy selection (was a spring) — a soft 180ms fade/scale.
    active.value = withTiming(selected ? 1 : 0, { duration: 180 });
  }, [selected, active]);

  const cardStyle = useAnimatedStyle(() => {
    const scale =
      interpolate(active.value, [0, 1], [1, 1.03]) *
      interpolate(pressed.value, [0, 1], [1, 0.97]);
    return {
      transform: [{ scale }],
      backgroundColor: interpolateColor(active.value, [0, 1], [PALETTE.card, PALETTE.cardSelected]),
      borderColor: interpolateColor(active.value, [0, 1], [PALETTE.border, PALETTE.accent]),
      shadowOpacity: interpolate(active.value, [0, 1], [0, 0.4], Extrapolation.CLAMP),
    };
  });

  const iconWrapStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(active.value, [0, 1], [PALETTE.iconBg, PALETTE.accentSoft]),
  }));

  const checkStyle = useAnimatedStyle(() => ({
    opacity: active.value,
    transform: [{ scale: interpolate(active.value, [0, 1], [0.5, 1]) }],
  }));

  return (
    <Pressable
      onPress={() => onPress(name)}
      onPressIn={() => {
        pressed.value = withTiming(1, { duration: 90 });
      }}
      onPressOut={() => {
        pressed.value = withTiming(0, { duration: 140 });
      }}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={`${name}, ${state}`}
    >
      <Animated.View style={[styles.card, cardStyle]}>
        <Animated.View style={[styles.checkBadge, checkStyle]} pointerEvents="none">
          <Check size={rs.ms(12)} color={PALETTE.badgeText} strokeWidth={4} />
        </Animated.View>

        <Animated.View style={[styles.iconCircle, iconWrapStyle]}>
          <Icon size={ICON_SIZE} color={selected ? PALETTE.accent : PALETTE.textSecondary} strokeWidth={2.4} />
        </Animated.View>

        <Text style={styles.name} numberOfLines={2} ellipsizeMode="tail">
          {name}
        </Text>
        <Text style={styles.state} numberOfLines={1} ellipsizeMode="tail">
          {state}
        </Text>
      </Animated.View>
    </Pressable>
  );
}

export const CityCard = React.memo(
  CityCardComponent,
  (a, b) =>
    a.name === b.name &&
    a.state === b.state &&
    a.selected === b.selected &&
    a.onPress === b.onPress &&
    a.icon === b.icon,
);

const styles = StyleSheet.create({
  card: {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    borderRadius: CARD_RADIUS,
    borderWidth: 1.5,
    // Tighter horizontal padding gives the city name more room to sit on one
    // line (kills "Ahmed…"); vertical padding stays comfortable. Card outer
    // size is unchanged — CARD_WIDTH/CARD_HEIGHT still drive the grid.
    paddingHorizontal: rs.ms(8),
    paddingVertical: rs.ms(12),
    alignItems: 'center',
    justifyContent: 'center',
    gap: rs.ms(6),
    // iOS-only accent glow, revealed only while selected (opacity animates 0→0.4).
    shadowColor: PALETTE.accent,
    shadowOffset: { width: 0, height: rs.ms(6) },
    shadowRadius: rs.ms(14),
  },
  iconCircle: {
    width: ICON_CIRCLE,
    height: ICON_CIRCLE,
    borderRadius: ICON_CIRCLE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: {
    fontFamily: FONT.semiBold,
    // 13px SemiBold gives long names (Gandhinagar/Bhavnagar) extra room to sit on
    // one line so they don't trail off; anything longer still wraps, never clips.
    fontSize: rs.fs(13),
    lineHeight: rs.fs(16),
    color: PALETTE.text,
    textAlign: 'center',
    maxWidth: '100%',
  },
  state: {
    fontFamily: FONT.medium,
    fontSize: rs.fs(13),
    lineHeight: rs.fs(16),
    color: PALETTE.textSecondary,
    textAlign: 'center',
    maxWidth: '100%',
  },
  checkBadge: {
    position: 'absolute',
    top: rs.ms(8),
    right: rs.ms(8),
    width: rs.ms(18),
    height: rs.ms(18),
    borderRadius: rs.ms(9),
    backgroundColor: PALETTE.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
