import { useCallback } from 'react';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useTabBarStore } from '@/stores/tabbar.store';

/**
 * Returns an `onScroll` handler for a tab screen's main scrollable that
 * hides the floating tab bar on scroll-down and reveals it on scroll-up.
 * Also resets the bar to visible whenever the screen regains focus.
 *
 * Usage:
 *   const onScroll = useTabBarScroll();
 *   <ScrollView onScroll={onScroll} scrollEventThrottle={16} ... />
 */
export function useTabBarScroll() {
  const handleScroll = useTabBarStore((s) => s.handleScroll);
  const reset = useTabBarStore((s) => s.reset);

  useFocusEffect(
    useCallback(() => {
      reset();
    }, [reset]),
  );

  return useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      handleScroll(e.nativeEvent.contentOffset.y);
    },
    [handleScroll],
  );
}
