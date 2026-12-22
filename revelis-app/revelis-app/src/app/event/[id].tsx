import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS, SPACING } from '@/constants/theme';
import { SCREEN_PADDING } from '@/constants/layout';
import { useEvent } from '@/features/events';
import { useDelayedLoading } from '@/hooks/useDelayedLoading';
import { GlassBackButton } from '@/components/ui';
import { EventDetailSkeleton } from '@/components/skeletons';
import EventDetailView from '@/components/shared/EventDetailView';

export default function EventDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const { data: currentEvent, isLoading } = useEvent(id);
  // Anti-flicker: skip the skeleton for sub-140ms (cached) loads.
  const showSkeleton = useDelayedLoading(isLoading || !currentEvent);

  if (isLoading || !currentEvent) {
    return (
      <View style={styles.screen}>
        {showSkeleton && <EventDetailSkeleton />}
        {/* Keep a way out while content resolves. */}
        <View style={[styles.floatingNav, { top: insets.top + SPACING.sm }]}>
          <GlassBackButton onPress={() => router.back()} accessibilityLabel="Back" />
        </View>
      </View>
    );
  }

  return <EventDetailView event={currentEvent} />;
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.appBlack,
  },
  floatingNav: {
    position: 'absolute',
    left: SCREEN_PADDING,
    zIndex: 20,
  },
});
