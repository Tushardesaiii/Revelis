import React from 'react';
import { Tabs } from 'expo-router';

import { GroundTabBar } from '@/components/GroundTabBar';
import { COLORS } from '@/theme';

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <GroundTabBar {...(props as any)} />}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: COLORS.appBlack },
      }}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="occupancy" />
    </Tabs>
  );
}
