// Production-quality skeleton primitives.
//
// A skeleton block is a calm dark surface with a single soft highlight band that
// sweeps across it left→right — the same "premium loading" feel as Airbnb /
// Stripe / YouTube. The sweep is driven by ONE module-level shared clock
// (`shimmerProgress`) so every skeleton on screen shimmers in perfect sync and
// the whole app pays for a single UI-thread animation, no matter how many
// placeholders are mounted.
//
// Building blocks:
//   <Skeleton />        — a single rounded block (the primitive)
//   <SkeletonText />    — n stacked text lines with a shorter last line
//   <SkeletonCircle />  — avatar / icon circle
//   <SkeletonImage />   — image / poster block (alias of Skeleton with image radius)

import React, { useEffect, useState } from 'react';
import {
  View,
  StyleSheet,
  StyleProp,
  ViewStyle,
  DimensionValue,
  LayoutChangeEvent,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  makeMutable,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  Easing,
  interpolate,
} from 'react-native-reanimated';
import { useReducedMotion } from '@/hooks/useReducedMotion';

// ── Skeleton palette ──────────────────────────────────────────────────────
// Tuned to sit on the app's near-black surfaces (appBlack / glassCard).
export const SKELETON = {
  /** Resting block colour. */
  base: '#181820',
  /** Slightly lighter block colour for elements layered on a card. */
  raised: '#20202C',
  /** The moving sheen colour (kept low-alpha so it reads as "premium", not flashy). */
  highlight: 'rgba(255,255,255,0.07)',
} as const;

const SHEEN: readonly [string, string, string] = [
  'transparent',
  SKELETON.highlight,
  'transparent',
];

// ── Single shared shimmer clock ───────────────────────────────────────────
// 0 → 1 ramp, repeated forever. Lazily started on first skeleton mount so the
// animation never runs when nothing is loading.
const shimmerProgress = makeMutable(0);
let shimmerStarted = false;

const SWEEP_DURATION = 1300; // ms for one pass — slow enough to feel calm.

function ensureShimmer() {
  if (shimmerStarted) return;
  shimmerStarted = true;
  shimmerProgress.value = withRepeat(
    withTiming(1, { duration: SWEEP_DURATION, easing: Easing.inOut(Easing.ease) }),
    -1,
    false,
  );
}

interface SkeletonProps {
  width?: DimensionValue;
  height?: DimensionValue;
  radius?: number;
  /** Use the slightly lighter resting colour (for blocks layered on a card). */
  raised?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function Skeleton({
  width = '100%',
  height = 14,
  radius = 8,
  raised = false,
  style,
}: SkeletonProps) {
  const [w, setW] = useState(0);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (!reduceMotion) ensureShimmer();
  }, [reduceMotion]);

  const onLayout = (e: LayoutChangeEvent) => {
    const next = e.nativeEvent.layout.width;
    if (next && Math.abs(next - w) > 0.5) setW(next);
  };

  // Sweep the sheen band from fully off the left edge to fully off the right.
  const sheenStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: interpolate(shimmerProgress.value, [0, 1], [-w, w]) }],
  }));

  return (
    <View
      onLayout={onLayout}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        {
          width,
          height,
          borderRadius: radius,
          backgroundColor: raised ? SKELETON.raised : SKELETON.base,
          overflow: 'hidden',
        },
        style,
      ]}
    >
      {w > 0 && !reduceMotion && (
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, sheenStyle]}>
          <LinearGradient
            colors={SHEEN as unknown as [string, string, string]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      )}
    </View>
  );
}

interface SkeletonTextProps {
  /** Number of lines. */
  lines?: number;
  /** Line height of each bar. */
  lineHeight?: number;
  /** Gap between lines. */
  gap?: number;
  /** Width of the final line (the others are full-width). */
  lastLineWidth?: DimensionValue;
  radius?: number;
  raised?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function SkeletonText({
  lines = 3,
  lineHeight = 12,
  gap = 8,
  lastLineWidth = '55%',
  radius = 6,
  raised,
  style,
}: SkeletonTextProps) {
  return (
    <View style={style}>
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton
          key={i}
          height={lineHeight}
          radius={radius}
          raised={raised}
          width={i === lines - 1 && lines > 1 ? lastLineWidth : '100%'}
          style={i > 0 ? { marginTop: gap } : undefined}
        />
      ))}
    </View>
  );
}

interface SkeletonCircleProps {
  size: number;
  raised?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function SkeletonCircle({ size, raised, style }: SkeletonCircleProps) {
  return <Skeleton width={size} height={size} radius={size / 2} raised={raised} style={style} />;
}

interface SkeletonImageProps {
  width?: DimensionValue;
  height?: DimensionValue;
  radius?: number;
  raised?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function SkeletonImage({ width = '100%', height = 200, radius = 24, raised, style }: SkeletonImageProps) {
  return <Skeleton width={width} height={height} radius={radius} raised={raised} style={style} />;
}

export default Skeleton;
