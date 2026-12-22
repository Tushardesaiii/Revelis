import React, { useEffect } from 'react';
import { View, StyleSheet, Dimensions } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withDelay,
  withSequence,
  Easing,
} from 'react-native-reanimated';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

interface ConfettiCannonProps {
  count: number;
  origin: { x: number; y: number };
  autoStart?: boolean;
  autoStartDelay?: number;
  colors?: string[];
  fadeOut?: boolean;
  explosionSpeed?: number;
  fallSpeed?: number;
}

const randomValue = (min: number, max: number) => Math.random() * (max - min) + min;

const ConfettiPiece = ({
  origin,
  color,
  delay,
  fadeOut,
  explosionSpeed,
  fallSpeed,
}: {
  origin: { x: number; y: number };
  color: string;
  delay: number;
  fadeOut: boolean;
  explosionSpeed: number;
  fallSpeed: number;
}) => {
  const width = randomValue(8, 16);
  const height = randomValue(6, 12);
  const isRounded = Math.random() > 0.5;

  const leftDelta = randomValue(0, 1);
  const topDelta = randomValue(0.7, 1);
  const swingDelta = randomValue(0.2, 1);
  
  const rotateXDelta = randomValue(0.3, 1) * 360 * 10;
  const rotateYDelta = randomValue(0.3, 1) * 360 * 5;
  const rotateZDelta = randomValue(0.3, 1) * 360 * 2;

  const anim = useSharedValue(0);

  useEffect(() => {
    anim.value = withDelay(
      delay,
      withSequence(
        // Phase 1: Explosion (shoot up and outwards)
        withTiming(1, {
          duration: explosionSpeed,
          easing: Easing.out(Easing.quad),
        }),
        // Phase 2: Fall (gravity pulls down to bottom of screen)
        withTiming(2, {
          duration: fallSpeed,
          easing: Easing.quad,
        })
      )
    );
  }, [delay, explosionSpeed, fallSpeed]);

  const animatedStyle = useAnimatedStyle(() => {
    const t = anim.value;
    
    let translateX = origin.x;
    let translateY = -origin.y; // bottom edge offset
    let rotateX = 0;
    let rotateY = 0;
    let rotateZ = 0;
    let swingX = 0;
    let opacity = 1;

    if (t <= 1) {
      // 0 to 1: Explosion phase
      translateX = origin.x + t * (leftDelta * SCREEN_WIDTH - origin.x);
      translateY = -origin.y + t * (-topDelta * SCREEN_HEIGHT - (-origin.y));
      rotateX = t * rotateXDelta;
      rotateY = t * rotateYDelta;
      rotateZ = t * rotateZDelta;
      
      // Sway left/right
      if (t <= 0.4) {
        const factor = t / 0.4;
        swingX = factor * (-(swingDelta * 30));
      } else {
        const factor = (t - 0.4) / 0.6;
        swingX = -(swingDelta * 30) + factor * (swingDelta * 30 - (-(swingDelta * 30)));
      }
    } else {
      // 1 to 2: Fall phase
      const ft = t - 1; // 0 to 1
      translateX = leftDelta * SCREEN_WIDTH;
      translateY = -topDelta * SCREEN_HEIGHT + ft * (0 - (-topDelta * SCREEN_HEIGHT));
      rotateX = rotateXDelta + ft * rotateXDelta;
      rotateY = rotateYDelta + ft * rotateYDelta;
      rotateZ = rotateZDelta + ft * rotateZDelta;

      // Sway left/right continues in fall
      if (ft <= 0.2) {
        const factor = ft / 0.2;
        swingX = (swingDelta * 30) + factor * (swingDelta * 30 * 2 - (swingDelta * 30));
      } else {
        const factor = (ft - 0.2) / 0.8;
        swingX = (swingDelta * 30 * 2) - factor * (swingDelta * 30 * 2);
      }

      if (fadeOut && ft > 0.8) {
        opacity = 1 - (ft - 0.8) / 0.2; // fade out in the last 20% of the lifetime
      }
    }

    return {
      opacity,
      transform: [
        { perspective: 100 }, // Required on iOS to prevent crashes during 3D rotateX/rotateY animations
        { translateX: translateX + swingX },
        { translateY: translateY },
        { rotateX: `${rotateX}deg` },
        { rotateY: `${rotateY}deg` },
        { rotate: `${rotateZ}deg` },
      ],
    };
  });

  return (
    <Animated.View
      style={[
        styles.piece,
        {
          width,
          height,
          backgroundColor: color,
          borderRadius: isRounded ? 100 : 0,
        },
        animatedStyle,
      ]}
      pointerEvents="none"
    />
  );
};

export default function ConfettiCannon({
  count,
  origin,
  autoStartDelay = 0,
  colors = ['#e67e22', '#2ecc71', '#3498db', '#e74c3c', '#1abc9c'],
  fadeOut = true,
  explosionSpeed = 350,
  fallSpeed = 3000,
}: ConfettiCannonProps) {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {Array.from({ length: count }).map((_, index) => (
        <ConfettiPiece
          key={index}
          origin={origin}
          color={colors[index % colors.length]}
          delay={autoStartDelay}
          fadeOut={fadeOut}
          explosionSpeed={explosionSpeed}
          fallSpeed={fallSpeed}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  piece: {
    position: 'absolute',
    left: 0,
    bottom: 0,
  },
});
