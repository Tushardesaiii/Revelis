import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { ChevronRight, LocateFixed } from 'lucide-react-native';
import { CONTAINER_RADIUS, FONT, ICON_CIRCLE, ICON_SIZE, PALETTE } from './layout';
import * as rs from '@/lib/responsive';

export interface CurrentLocationCardProps {
  title: string;
  subtitle: string;
  detecting: boolean;
  active: boolean;
  onPress: () => void;
}

function CurrentLocationCardComponent({ title, subtitle, detecting, active, onPress }: CurrentLocationCardProps) {
  const pressed = useSharedValue(0);
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 - pressed.value * 0.02 }],
  }));

  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => {
        pressed.value = withTiming(1, { duration: 90 });
      }}
      onPressOut={() => {
        pressed.value = withTiming(0, { duration: 140 });
      }}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={`Use current location. ${subtitle}`}
    >
      <Animated.View style={[styles.container, active && styles.containerActive, animatedStyle]}>
        <View style={[styles.iconCircle, active && styles.iconCircleActive]}>
          {detecting ? (
            <ActivityIndicator size="small" color={PALETTE.accent} />
          ) : (
            <LocateFixed size={ICON_SIZE - 2} color={active ? PALETTE.accent : PALETTE.textSecondary} strokeWidth={2.4} />
          )}
        </View>

        <View style={styles.textWrap}>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          <Text style={[styles.subtitle, active && styles.subtitleActive]} numberOfLines={1}>
            {subtitle}
          </Text>
        </View>

        <ChevronRight size={rs.ms(20)} color={PALETTE.textSecondary} strokeWidth={2.2} />
      </Animated.View>
    </Pressable>
  );
}

export const CurrentLocationCard = React.memo(CurrentLocationCardComponent);

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs.ms(14),
    padding: rs.ms(14),
    borderRadius: CONTAINER_RADIUS,
    backgroundColor: PALETTE.card,
    borderWidth: 1.5,
    borderColor: PALETTE.border,
  },
  containerActive: {
    borderColor: PALETTE.accent,
    backgroundColor: PALETTE.cardSelected,
  },
  iconCircle: {
    width: ICON_CIRCLE,
    height: ICON_CIRCLE,
    borderRadius: ICON_CIRCLE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: PALETTE.iconBg,
  },
  iconCircleActive: {
    backgroundColor: PALETTE.accentSoft,
  },
  textWrap: {
    flex: 1,
  },
  title: {
    fontFamily: FONT.semiBold,
    fontSize: rs.fs(16),
    color: PALETTE.text,
  },
  subtitle: {
    fontFamily: FONT.regular,
    fontSize: rs.fs(13),
    color: PALETTE.textSecondary,
    marginTop: rs.ms(2),
  },
  subtitleActive: {
    color: PALETTE.accent,
    fontFamily: FONT.medium,
  },
});
