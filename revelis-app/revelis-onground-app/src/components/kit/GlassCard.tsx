import React from 'react';
import { Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

import { EFFECTS, GRADIENTS, HOLO_SHIMMER, RADIUS } from '@/theme';
import { ShimmerBorder } from './ShimmerBorder';

interface GlassCardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  hasBorder?: boolean;
  borderColors?: readonly string[];
  onPress?: () => void;
  radius?: number;
  /** Animated holographic shimmer border (the signature Revelis effect). */
  holo?: boolean;
}

/** Frosted dark card with an optional diagonal neon gradient hairline. */
export function GlassCard({
  children,
  style,
  hasBorder = true,
  borderColors = GRADIENTS.neonBorder,
  onPress,
  radius = RADIUS.card,
  holo = false,
}: GlassCardProps) {
  const inner: ViewStyle = {
    backgroundColor: EFFECTS.glassFill,
    borderRadius: hasBorder ? radius - 1 : radius,
    overflow: 'hidden',
  };

  const body = holo ? (
    <ShimmerBorder
      borderRadius={radius}
      borderWidth={1.5}
      innerColor={EFFECTS.glassFill}
      colors={HOLO_SHIMMER}
      spinDuration={4800}
      innerStyle={[styles.fill, style as ViewStyle]}
    >
      {children}
    </ShimmerBorder>
  ) : hasBorder ? (
    <LinearGradient
      colors={borderColors as [string, string, ...string[]]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.border, { borderRadius: radius }]}
    >
      <View style={[inner, styles.fill, style]}>{children}</View>
    </LinearGradient>
  ) : (
    <View style={[inner, style]}>{children}</View>
  );

  if (onPress) {
    return (
      <Pressable onPress={onPress} style={({ pressed }) => pressed && styles.pressed}>
        {body}
      </Pressable>
    );
  }
  return body;
}

const styles = StyleSheet.create({
  border: { padding: 1 },
  // Grow to fill a fixed-height parent, but fall back to content height in an
  // auto-sized flex column (e.g. the scan-result card) instead of collapsing.
  fill: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto' },
  pressed: { opacity: 0.85, transform: [{ scale: 0.99 }] },
});
