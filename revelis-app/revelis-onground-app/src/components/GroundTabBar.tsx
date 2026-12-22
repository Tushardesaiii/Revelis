import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';

import { Icon, IconName } from '@/components/kit';
import { COLORS, FONTS } from '@/theme';

/** Minimal slice of the react-navigation tab-bar props we actually use. */
interface TabBarProps {
  state: { index: number; routes: { key: string; name: string }[] };
  navigation: {
    emit: (e: { type: 'tabPress'; target: string; canPreventDefault: boolean }) => {
      defaultPrevented: boolean;
    };
    navigate: (name: string) => void;
  };
}

const TAB_META: Record<string, { label: string; icon: IconName }> = {
  index: { label: 'Scan', icon: 'qr' },
  occupancy: { label: 'History', icon: 'gauge' },
};

/**
 * Floating dark tab bar — matches the consumer `revelis-app` bottom bar:
 * a single rounded pill with icon + label stacked, white when active and a
 * short pink underline marking the focused tab.
 */
export function GroundTabBar({ state, navigation }: TabBarProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.wrap, { paddingBottom: insets.bottom || 12 }]}>
      <View style={styles.bar}>
        {state.routes.map((route, index) => {
          const meta = TAB_META[route.name];
          if (!meta) return null;
          const focused = state.index === index;

          const onPress = () => {
            Haptics.selectionAsync().catch(() => {});
            const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) navigation.navigate(route.name);
          };

          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              style={styles.tabItem}
              accessibilityRole="tab"
              accessibilityLabel={meta.label}
              accessibilityState={{ selected: focused }}
            >
              <Icon name={meta.icon} size={22} color={focused ? '#FFFFFF' : '#8A8A93'} />
              <Text style={[styles.tabLabel, focused && styles.tabLabelActive]} numberOfLines={1}>
                {meta.label}
              </Text>
              <View style={[styles.tabUnderline, focused && styles.tabUnderlineActive]} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 16,
    backgroundColor: 'transparent',
  },
  // Single full-width bar (matches revelis-app: #0C0C10 with a faint hairline).
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 66,
    borderRadius: 30,
    paddingHorizontal: 8,
    backgroundColor: '#0C0C10',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingVertical: 6,
  },
  tabLabel: {
    fontFamily: FONTS.medium,
    fontSize: 11,
    color: '#8A8A93',
  },
  tabLabelActive: {
    color: '#FFFFFF',
    fontFamily: FONTS.semiBold,
    fontWeight: '600',
  },
  // Short pink indicator under the active tab; transparent (space reserved)
  // when inactive so item heights stay aligned.
  tabUnderline: {
    width: 16,
    height: 3,
    borderRadius: 2,
    marginTop: 2,
    backgroundColor: 'transparent',
  },
  tabUnderlineActive: {
    backgroundColor: COLORS.neonPink,
  },
});
