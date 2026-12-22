import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';

import { COLORS, FONTS, GRADIENTS, HOLO_SHIMMER, SPACING } from '@/theme';

type Size = 'sm' | 'md' | 'lg';

interface GradientButtonProps {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  size?: Size;
  fullWidth?: boolean;
  icon?: React.ReactNode;
  /** Override the edge colours (e.g. success/danger gradients). */
  edgeColors?: readonly string[];
  /** Solid fill instead of the deep-black restrained look. */
  fillColors?: readonly string[];
  textColor?: string;
  /** Continuously rotate the gradient edge for a shimmering border. */
  shimmer?: boolean;
  /** Signature holographic shimmer sweep (the "Send OTP" effect). Implies shimmer. */
  holo?: boolean;
}

const HEIGHT: Record<Size, number> = { sm: 44, md: 52, lg: 58 };
const FONT: Record<Size, number> = { sm: 15, md: 16, lg: 17 };

/**
 * Primary CTA — deep-black fill with a thin gradient edge, matching the
 * revelis-app restrained button treatment. Pass `fillColors` for a solid
 * coloured button, or `holo` for the signature holographic shimmer sweep.
 */
export function GradientButton({
  title,
  onPress,
  disabled = false,
  loading = false,
  size = 'md',
  fullWidth = true,
  icon,
  edgeColors = GRADIENTS.primaryEdge,
  fillColors,
  textColor = '#F2F0FF',
  shimmer = false,
  holo = false,
}: GradientButtonProps) {
  const height = HEIGHT[size];
  const radius = height / 2;

  const rotation = useSharedValue(0);
  const [shimmerW, setShimmerW] = useState(0);

  // `holo` always animates; the sweep is calmer (4800ms) to match revelis.
  const animateShimmer = (shimmer || holo) && !fillColors;

  useEffect(() => {
    if (!animateShimmer) return;
    rotation.value = withRepeat(
      withTiming(360, { duration: holo ? 4800 : 3000, easing: Easing.linear }),
      -1,
      false,
    );
  }, [animateShimmer, holo]);

  const spinStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.value}deg` }],
  }));

  const handlePress = () => {
    if (disabled || loading) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    onPress();
  };

  const container: ViewStyle = {
    height,
    borderRadius: radius,
    overflow: 'hidden',
    opacity: disabled ? 0.4 : 1,
    alignSelf: fullWidth ? 'stretch' : 'flex-start',
  };

  // Square that fully covers the button at any rotation angle.
  const shimmerDiag =
    animateShimmer && shimmerW > 0
      ? Math.ceil(Math.sqrt(shimmerW * shimmerW + height * height)) + 8
      : 0;

  // `holo` forces the signature sweep; else honour explicit edge colours.
  const borderColors = holo ? HOLO_SHIMMER : edgeColors;

  const content = (
    <View style={styles.row}>
      {loading ? (
        <ActivityIndicator color={textColor} size="small" />
      ) : (
        <>
          {icon ? <View style={styles.icon}>{icon}</View> : null}
          <Text style={[styles.label, { fontSize: FONT[size], color: textColor }]} numberOfLines={1}>
            {title}
          </Text>
        </>
      )}
    </View>
  );

  return (
    <Pressable
      onPress={handlePress}
      disabled={disabled || loading}
      style={({ pressed }) => [container, pressed && { transform: [{ scale: 0.98 }] }]}
      onLayout={animateShimmer ? (e) => setShimmerW(e.nativeEvent.layout.width) : undefined}
      accessibilityRole="button"
      accessibilityLabel={title}
    >
      {fillColors ? (
        <LinearGradient
          colors={fillColors as [string, string, ...string[]]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={StyleSheet.absoluteFill}
        />
      ) : animateShimmer ? (
        <>
          {shimmerDiag > 0 && (
            <Animated.View
              pointerEvents="none"
              style={[
                {
                  position: 'absolute',
                  width: shimmerDiag,
                  height: shimmerDiag,
                  left: (shimmerW - shimmerDiag) / 2,
                  top: (height - shimmerDiag) / 2,
                },
                spinStyle,
              ]}
            >
              <LinearGradient
                colors={borderColors as unknown as [string, string, ...string[]]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={{ width: shimmerDiag, height: shimmerDiag }}
              />
            </Animated.View>
          )}
          <View style={[styles.inner, { bottom: 1.5, borderRadius: radius - 1.5 }]} />
        </>
      ) : (
        <>
          <LinearGradient
            colors={borderColors as [string, string, ...string[]]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          <View style={[styles.inner, { bottom: 1.5, borderRadius: radius - 1.5 }]} />
        </>
      )}
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  inner: {
    position: 'absolute',
    left: 1.5,
    right: 1.5,
    top: 1.5,
    backgroundColor: '#0C0C10',
  },
  // Absolutely fill the button so the centred label always gets the full
  // width — avoids the flex `min-width: auto` clip that truncated CTAs.
  row: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.md,
  },
  icon: { marginRight: SPACING.sm },
  label: { fontFamily: FONTS.semiBold, fontWeight: '600', letterSpacing: 0.3, flexShrink: 1 },
});
