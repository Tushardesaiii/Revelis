import React, { useEffect, useState } from 'react';
import { View, StyleProp, ViewStyle, LayoutChangeEvent } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  Easing,
} from 'react-native-reanimated';

// Default: subtle steel/grey shimmer (onboarding "Get Started" button / selected date chip)
const SHIMMER_COLORS = [
  'rgba(10,10,15,0)',
  'rgba(30,30,38,0.8)',
  'rgba(55,55,65,1)',
  'rgba(70,70,82,1)',
  'rgba(55,55,65,1)',
  'rgba(30,30,38,0.8)',
  'rgba(10,10,15,0)',
] as const;

// Iridescent neon ring (matches the logo shimmer): pink → purple → blue → cyan, looped.
// Pass via `colors={NEON_SHIMMER_COLORS}` for the holographic border.
export const NEON_SHIMMER_COLORS = [
  '#FF4FA3',
  '#A35CFF',
  '#7A52FF',
  '#4B54FF',
  '#5E7CFF',
  '#A35CFF',
  '#FF4FA3',
] as const;

interface Props {
  children: React.ReactNode;
  borderRadius: number;
  innerColor: string;
  borderWidth?: number;
  /** Rotating gradient stops. Defaults to the subtle grey shimmer. */
  colors?: readonly string[];
  /** Full-rotation duration in ms (higher = slower shimmer). Defaults to 3000. */
  spinDuration?: number;
  style?: StyleProp<ViewStyle>;
  innerStyle?: StyleProp<ViewStyle>;
}

/**
 * Wraps arbitrary-size content with a rotating gradient "shimmer" border.
 * Measures itself via onLayout so it works for dynamic-height cards.
 */
export default function ShimmerBorder({
  children,
  borderRadius,
  innerColor,
  borderWidth = 1.5,
  colors = SHIMMER_COLORS,
  spinDuration = 3000,
  style,
  innerStyle,
}: Props) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const diag = Math.ceil(Math.sqrt(size.w * size.w + size.h * size.h)) + 8;

  const rotation = useSharedValue(0);

  useEffect(() => {
    rotation.value = withRepeat(
      withTiming(360, { duration: spinDuration, easing: Easing.linear }),
      -1,
      false,
    );
  }, [spinDuration]);

  const spinStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.value}deg` }],
  }));

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setSize({ w: width, h: height });
  };

  return (
    <View style={[{ borderRadius, overflow: 'hidden' }, style]} onLayout={onLayout}>
      {size.w > 0 && (
        <Animated.View
          pointerEvents="none"
          style={[
            {
              position: 'absolute',
              width: diag,
              height: diag,
              left: (size.w - diag) / 2,
              top: (size.h - diag) / 2,
            },
            spinStyle,
          ]}
        >
          <LinearGradient
            colors={colors as unknown as [string, string, ...string[]]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{ width: diag, height: diag }}
          />
        </Animated.View>
      )}
      <View
        style={[
          {
            margin: borderWidth,
            borderRadius: borderRadius - borderWidth,
            backgroundColor: innerColor,
          },
          innerStyle,
        ]}
      >
        {children}
      </View>
    </View>
  );
}
