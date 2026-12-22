// App launch / session-restore loader.
//
// A single centred brand mark on pure black that gently "breathes" (a slow
// scale + a soft aura pulse) and fades in on mount. Deliberately minimal — no
// spinner, no copy — so it reads as a polished native launch screen rather than
// a placeholder. Matches the native splash background for a seamless hand-off.

import React, { useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { COLORS } from '@/constants/theme';
import * as rs from '@/lib/responsive';

const LOGO = require('../../assets/app-logo.png');
const BREATH = 1500; // ms per half-cycle — slow and calm.

export default function BrandLoader() {
  const enter = useSharedValue(0); // 0 → 1 mount fade/scale-in
  const breath = useSharedValue(0); // 0 ↔ 1 looping breathe

  useEffect(() => {
    enter.value = withTiming(1, { duration: 520, easing: Easing.out(Easing.cubic) });
    breath.value = withRepeat(
      withSequence(
        withTiming(1, { duration: BREATH, easing: Easing.inOut(Easing.ease) }),
        withTiming(0, { duration: BREATH, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      false,
    );
  }, []);

  const logoStyle = useAnimatedStyle(() => {
    const scale = 0.94 + enter.value * 0.06 + breath.value * 0.045;
    return { opacity: enter.value, transform: [{ scale }] };
  });

  // Two stacked, low-alpha circles fake a soft radial aura that pulses with the
  // breath — no blur dependency, no hard edge near the mark.
  const auraOuter = useAnimatedStyle(() => ({ opacity: enter.value * (0.06 + breath.value * 0.06) }));
  const auraInner = useAnimatedStyle(() => ({ opacity: enter.value * (0.1 + breath.value * 0.1) }));

  return (
    <View style={styles.root}>
      <Animated.View style={[styles.auraOuter, auraOuter]} />
      <Animated.View style={[styles.auraInner, auraInner]} />
      <Animated.Image source={LOGO} style={[styles.logo, logoStyle]} resizeMode="contain" />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.appBlack,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: {
    width: rs.ms(116),
    height: rs.ms(116),
  },
  auraOuter: {
    position: 'absolute',
    width: rs.ms(320),
    height: rs.ms(320),
    borderRadius: rs.ms(160),
    backgroundColor: COLORS.royalPurple,
  },
  auraInner: {
    position: 'absolute',
    width: rs.ms(210),
    height: rs.ms(210),
    borderRadius: rs.ms(105),
    backgroundColor: COLORS.neonPink,
  },
});
