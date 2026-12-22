import React, { useEffect } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Text } from '@/components/ui/AppText';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as haptics from '@/lib/haptics';
import { COLORS, FONTS } from '@/constants/theme';
import { useTabBarStore } from '@/stores/tabbar.store';
import {
  SCREEN_PADDING,
  TAB_BAR_PILL_HEIGHT,
  TAB_BAR_BOTTOM_GAP,
  TAB_BAR_ANIM_DURATION,
} from '@/constants/layout';
import * as rs from '@/lib/responsive';

/**
 * Floating circular SOS button — bottom-right. It sits just above the floating
 * tab bar while the bar is shown, and slides fully off the bottom of the screen
 * while fading out (in sync with the bar) when the bar hides on scroll. Rendered
 * globally from the tabs layout; home only.
 */
export default function SosButton() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const hidden = useTabBarStore((s) => s.hidden);

  // Resting position: just above the floating tab bar.
  const bottomVisible =
    Math.max(insets.bottom, TAB_BAR_BOTTOM_GAP) + TAB_BAR_PILL_HEIGHT + 16;
  // Travel far enough down that the whole 56px button (plus its glow/shadow)
  // clears the bottom edge — so it disappears rather than parking in the corner.
  const hideOffset = bottomVisible + 56 + 40;

  // 0 → bar visible (rest above the bar); 1 → bar hidden (slid off-screen + faded).
  // Same driver, duration and easing as the tab bar's hideTY (see (tabs)/_layout.tsx)
  // so the two stay frame-for-frame proportional and vanish together.
  const shift = useSharedValue(hidden ? 1 : 0);

  useEffect(() => {
    shift.value = withTiming(hidden ? 1 : 0, {
      duration: TAB_BAR_ANIM_DURATION,
      easing: Easing.inOut(Easing.ease),
    });
  }, [hidden, shift]);

  // Slide DOWN off-screen and fade out as the bar hides.
  const animStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: shift.value * hideOffset }],
    opacity: 1 - shift.value,
  }));

  const onPress = () => {
    haptics.warning();
    router.push('/safety' as any);
  };

  return (
    <Animated.View
      style={[styles.btnContainer, { bottom: bottomVisible }, animStyle]}
      pointerEvents={hidden ? 'none' : 'auto'}
    >
      <Pressable
        onPress={onPress}
        style={styles.btn}
        accessibilityRole="button"
        accessibilityLabel="SOS — open safety"
        hitSlop={6}
      >
        <Text style={styles.label}>SOS</Text>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  btnContainer: {
    position: 'absolute',
    right: SCREEN_PADDING,
    zIndex: 50,
  },
  btn: {
    width: rs.ms(56),
    height: rs.ms(56),
    borderRadius: rs.ms(28),
    backgroundColor: COLORS.danger,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.25)',
    shadowColor: COLORS.danger,
    shadowOpacity: 0.5,
    shadowRadius: rs.ms(10),
    shadowOffset: { width: 0, height: rs.ms(4) },
    elevation: 10,
  },
  label: {
    fontFamily: FONTS.semiBold,
    fontSize: rs.fs(15),
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
});
