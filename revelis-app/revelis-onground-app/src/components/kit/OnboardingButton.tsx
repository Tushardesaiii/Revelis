import React, { useEffect } from 'react';
import { View, Text, Pressable, StyleSheet, Dimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  useSharedValue, useAnimatedStyle,
  withRepeat, withTiming, Easing,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';

import { FONTS } from '@/theme';

const SCREEN_W = Dimensions.get('window').width;
const BTN_H = 58;
const BTN_R = 29;
const PAD = 24;
const BTN_W = SCREEN_W - PAD * 2;
const DIAG = Math.ceil(Math.sqrt(BTN_W * BTN_W + BTN_H * BTN_H)) + 8;

// Default "Get Started" shimmer: a soft steel light-band that sweeps around a dark border.
const BORDER_COLORS = [
  'rgba(10,10,15,0)',
  'rgba(30,30,38,0.8)',
  'rgba(55,55,65,1)',
  'rgba(70,70,82,1)',
  'rgba(55,55,65,1)',
  'rgba(30,30,38,0.8)',
  'rgba(10,10,15,0)',
] as const;

interface Props {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  /** Rotating border gradient stops. Defaults to the restrained grey shimmer. */
  colors?: readonly string[];
  /** Full-rotation duration in ms (lower = faster shimmer). Defaults to 3000. */
  spinDuration?: number;
}

/**
 * Pixel-identical port of `revelis-app`'s onboarding "Get Started" button:
 * a dark pill with a rotating shimmer-border. Pass `colors={HOLO_SHIMMER}`
 * for the signature holographic sweep.
 */
export function OnboardingButton({
  label,
  onPress,
  disabled = false,
  colors = BORDER_COLORS,
  spinDuration = 3000,
}: Props) {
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

  const handlePress = () => {
    if (disabled) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    onPress();
  };

  return (
    <Pressable onPress={handlePress} style={{ opacity: disabled ? 0.4 : 1 }}>
      <View style={styles.glowShadow}>
        <View style={styles.clipBorder}>
          <Animated.View style={[styles.rotatingWrap, spinStyle]}>
            <LinearGradient
              colors={colors as unknown as [string, string, ...string[]]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{ width: DIAG, height: DIAG }}
            />
          </Animated.View>
          <View style={styles.darkInner}>
            <Text style={styles.btnText}>{label}</Text>
          </View>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  glowShadow: {
    borderRadius: BTN_R,
  },
  clipBorder: {
    width: BTN_W,
    height: BTN_H,
    borderRadius: BTN_R,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rotatingWrap: {
    position: 'absolute',
    width: DIAG,
    height: DIAG,
    alignItems: 'center',
    justifyContent: 'center',
  },
  darkInner: {
    width: BTN_W - 2.5,
    height: BTN_H - 2.5,
    borderRadius: BTN_R - 1,
    backgroundColor: '#0D0D0F',
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: {
    fontFamily: FONTS.semiBold,
    fontSize: 17,
    color: '#E8E8F2',
    letterSpacing: 0.3,
  },
});
