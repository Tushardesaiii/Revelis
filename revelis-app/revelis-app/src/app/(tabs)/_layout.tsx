import React, { useEffect, useState } from 'react';
import { View, Pressable, StyleSheet, Image } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { Tabs, usePathname } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import Svg, {
  Defs,
  LinearGradient as SvgGradient,
  Stop,
  Circle,
} from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as haptics from '@/lib/haptics';
import { COLORS, GRADIENTS, TYPOGRAPHY, SPACING, FONTS, HOLO_SHIMMER } from '@/constants/theme';
import {
  TAB_BAR_PILL_HEIGHT,
  TAB_BAR_BOTTOM_GAP,
  TAB_BAR_ANIM_DURATION,
  SCREEN_PADDING,
} from '@/constants/layout';
import ShimmerBorder from '@/components/ui/ShimmerBorder';
import SosButton from '@/components/SosButton';
import { useTabBarStore } from '@/stores/tabbar.store';
import {
  TabHome,
  TabReveliAI,
  TabProfile,
  IconQR,
  TabVibes,
} from '@/components/icons';
import * as rs from '@/lib/responsive';

// Pill / bar height (shared so screens can reserve the exact space).
const AI_SIZE = TAB_BAR_PILL_HEIGHT;
// Round Revelis AI button — slightly shorter than the pill, full-black icon
// with a gradient border ring (matches active-stories: pink → purple → blue).
const AI_BTN_SIZE = 58;
const AI_STROKE = 2.5;
const AI_R = AI_BTN_SIZE / 2 - AI_STROKE / 2;

// Bar surface — matches the home screen background (COLORS.appBlack), opaque
// so the shimmer border doesn't bleed through.
const BAR_SURFACE = COLORS.appBlack;

// Shimmering gradient border for the tab-bar pill — the signature holographic
// sweep (same effect as the "Send OTP" button).
const TAB_BORDER_COLORS = HOLO_SHIMMER;

interface TabBarItemProps {
  label: string;
  isFocused: boolean;
  Icon: any;
  onPress: () => void;
  onLongPress: () => void;
}

const TabBarItem: React.FC<TabBarItemProps> = ({
  label,
  isFocused,
  Icon,
  onPress,
  onLongPress,
}) => {
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      style={styles.tabItem}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: isFocused }}
    >
      <Icon size={rs.ms(22)} color={isFocused ? '#FFFFFF' : '#8A8A93'} />
      <Text
        style={[styles.tabLabel, isFocused && styles.tabLabelActive]}
        numberOfLines={1}
      >
        {label}
      </Text>
      <View
        style={[styles.tabUnderline, isFocused && styles.tabUnderlineActive]}
      />
    </Pressable>
  );
};

const TAB_CONFIG = [
  { name: 'home', label: 'Home', Icon: TabHome },
  { name: 'reveli-ai', label: 'Revelis AI', Icon: TabReveliAI, isAI: true },
  { name: 'vibes', label: 'Vibes', Icon: TabVibes },
  { name: 'bookings', label: 'Ticketoze', Icon: IconQR },
  { name: 'profile', label: 'Profile', Icon: TabProfile },
];

function CustomTabBar({ state, navigation }: any) {
  const insets = useSafeAreaInsets();

  // Rotating shimmer border around the pill (matches the Get Started button).
  const rotation = useSharedValue(0);
  const [pillW, setPillW] = useState(0);
  useEffect(() => {
    rotation.value = withRepeat(
      withTiming(360, { duration: 4800, easing: Easing.linear }),
      -1,
      false,
    );
  }, []);
  const spinStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.value}deg` }],
  }));
  const diag =
    pillW > 0 ? Math.ceil(Math.sqrt(pillW * pillW + AI_SIZE * AI_SIZE)) + 8 : 0;

  // Slide the bar off-screen on scroll-down, back up on scroll-up.
  // Also keep it fully hidden on the AI, My Tickets (bookings) and Profile
  // screens (Profile has its own back button, so it shows no bottom nav).
  const hidden =
    useTabBarStore((s) => s.hidden) ||
    state.index === TAB_CONFIG.findIndex((t) => t.isAI) ||
    state.index === TAB_CONFIG.findIndex((t) => t.name === 'bookings') ||
    state.index === TAB_CONFIG.findIndex((t) => t.name === 'profile');
  const hideOffset = AI_SIZE + Math.max(insets.bottom, TAB_BAR_BOTTOM_GAP) + 40;
  const hideTY = useSharedValue(0);
  useEffect(() => {
    // Duration + easing must match SosButton's exactly — both read the same
    // `hidden` boolean and need to stay frame-for-frame proportional so they
    // never cross paths / collide mid-slide.
    hideTY.value = withTiming(hidden ? hideOffset : 0, {
      duration: TAB_BAR_ANIM_DURATION,
      easing: Easing.inOut(Easing.ease),
    });
  }, [hidden, hideOffset]);
  const hideStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: hideTY.value }],
    opacity: 1 - hideTY.value / (hideOffset || 1),
  }));

  const go = (route: any, index: number) => () => {
    haptics.tap();
    const event = navigation.emit({
      type: 'tabPress',
      target: route.key,
      canPreventDefault: true,
    });
    if (state.index !== index && !event.defaultPrevented) {
      navigation.navigate(route.name);
    }
  };

  const longPress = (route: any) => () => {
    haptics.tap();
    navigation.emit({ type: 'tabLongPress', target: route.key });
  };

  // Split: 4 main tabs in the pill, Revelis AI as a separate round button
  const aiIndex = TAB_CONFIG.findIndex((t) => t.isAI);
  const aiRoute = state.routes[aiIndex];
  const aiFocused = state.index === aiIndex;
  const mainTabs = state.routes
    .map((route: any, index: number) => ({ route, index, config: TAB_CONFIG[index] }))
    .filter((t: any) => t.config && !t.config.isAI);

  // Split the 4 main tabs around the centered Revelis AI button:
  // [home, vibes] · (AI) · [bookings, profile].
  const half = Math.ceil(mainTabs.length / 2);
  const leftTabs = mainTabs.slice(0, half);
  const rightTabs = mainTabs.slice(half);

  return (
    <Animated.View
      style={[
        styles.tabBarWrap,
        { paddingBottom: Math.max(insets.bottom, TAB_BAR_BOTTOM_GAP) },
        hideStyle,
      ]}
    >
      <View style={styles.tabBar}>
        {leftTabs.map(({ route, index, config }: any) => (
          <TabBarItem
            key={route.key}
            label={config.label}
            isFocused={state.index === index}
            Icon={config.Icon}
            onPress={go(route, index)}
            onLongPress={longPress(route)}
          />
        ))}

        {/* Revelis AI — centered round button that pops above the bar */}
        {aiRoute && (
          <View style={styles.aiSlot}>
            <Pressable
              onPress={go(aiRoute, aiIndex)}
              onLongPress={longPress(aiRoute)}
              accessibilityRole="tab"
              accessibilityLabel="Revelis AI"
              accessibilityState={{ selected: aiFocused }}
            >
              <ShimmerBorder
                borderRadius={AI_BTN_SIZE / 2}
                borderWidth={AI_STROKE}
                innerColor="#000"
                colors={HOLO_SHIMMER}
                spinDuration={4800}
                style={styles.aiButton}
                innerStyle={styles.aiButtonInner}
              >
                <Image
                  source={require('../../../assets/app-logo.png')}
                  style={styles.aiLogo}
                  resizeMode="contain"
                />
              </ShimmerBorder>
            </Pressable>
          </View>
        )}

        {rightTabs.map(({ route, index, config }: any) => (
          <TabBarItem
            key={route.key}
            label={config.label}
            isFocused={state.index === index}
            Icon={config.Icon}
            onPress={go(route, index)}
            onLongPress={longPress(route)}
          />
        ))}
      </View>
    </Animated.View>
  );
}

export default function TabsLayout() {
  const pathname = usePathname();
  // SOS is a home-screen affordance only — keep it off the other tabs.
  const onHome = pathname === '/home' || pathname === '/(tabs)/home';

  return (
    <View style={styles.tabsRoot}>
      <Tabs
        tabBar={(props) => <CustomTabBar {...props} />}
        screenOptions={{
          headerShown: false,
        }}
      >
        <Tabs.Screen name="home/index" options={{ title: 'Home' }} />
        <Tabs.Screen name="reveli-ai/index" options={{ title: 'Revelis AI' }} />
        <Tabs.Screen name="vibes/index" options={{ title: 'Vibes' }} />
        <Tabs.Screen name="bookings/index" options={{ title: 'Tickets' }} />
        <Tabs.Screen name="profile/index" options={{ title: 'Profile' }} />
      </Tabs>
      {/* Floating SOS button — bottom-right, above the tab bar. Home only. */}
      {onHome && <SosButton />}
    </View>
  );
}

const styles = StyleSheet.create({
  tabsRoot: {
    flex: 1,
  },
  // Floating wrapper pinned to the bottom — row: pill + AI button
  tabBarWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: SCREEN_PADDING,
  },
  // Single full-width bar holding all tabs with the AI button centered.
  tabBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: rs.ms(66),
    borderRadius: rs.ms(30),
    paddingHorizontal: rs.ms(8),
    backgroundColor: '#0C0C10',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  // Rotating gradient that creates the shimmering border
  tabBarRotating: {
    position: 'absolute',
  },
  // Dark inner surface that holds the tabs, inset to reveal the border
  tabBarInner: {
    ...StyleSheet.absoluteFillObject,
    margin: rs.ms(1.5),
    borderRadius: AI_SIZE / 2 - 1.5,
    backgroundColor: BAR_SURFACE,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: rs.ms(1.5),
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: rs.ms(3),
    paddingVertical: rs.ms(6),
  },
  tabLabel: {
    fontFamily: FONTS.medium,
    fontSize: rs.fs(11),
    color: '#8A8A93',
  },
  tabLabelActive: {
    color: '#FFFFFF',
    fontFamily: FONTS.semiBold,
    fontWeight: '600',
  },
  // Short pink indicator under the active tab; transparent (but space-reserved)
  // when inactive so item heights stay aligned.
  tabUnderline: {
    width: rs.ms(16),
    height: rs.ms(3),
    borderRadius: rs.ms(2),
    marginTop: rs.ms(2),
    backgroundColor: 'transparent',
  },
  tabUnderlineActive: {
    backgroundColor: COLORS.neonPink,
  },
  // Separate round Revelis AI button on the right — full-black fill with an
  // SVG gradient border ring (see AI_RING above); no shadow.
  aiButton: {
    width: AI_BTN_SIZE,
    height: AI_BTN_SIZE,
    borderRadius: AI_BTN_SIZE / 2,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#000',
  },
  aiButtonInner: {
    // Fill the button (inset by the stroke via ShimmerBorder's margin) so the
    // black surface covers the rotating gradient, leaving only a clean circular
    // ring — otherwise the gradient bleeds to the corners and reads as a square.
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  aiLogo: {
    width: rs.ms(40),
    height: rs.ms(40),
  },
  // Center slot — a dark circular "halo" that floats the round AI button above
  // the bar's top edge (matches the reference design). The halo shares the bar
  // colour so its lower half blends in while the raised top reads as a notch.
  aiSlot: {
    width: rs.ms(70),
    height: rs.ms(70),
    borderRadius: rs.ms(35),
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: rs.ms(-26),
    backgroundColor: '#0C0C10',
    shadowColor: '#000',
    shadowOpacity: 0.45,
    shadowRadius: rs.ms(8),
    shadowOffset: { width: 0, height: rs.ms(4) },
    elevation: 8,
  },
});
