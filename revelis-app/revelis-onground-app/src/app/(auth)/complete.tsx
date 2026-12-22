import React, { useRef } from 'react';
import { Dimensions, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import * as Haptics from 'expo-haptics';

import { Txt } from '@/components/kit';
import { useSession } from '@/store/session-store';
import { COLORS, FONTS, SPACING } from '@/theme';

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window');
const H_PAD = SPACING.xl;
const GLOW_H = Math.round(SCREEN_H * 0.66);

export default function CompleteScreen() {
  const insets = useSafeAreaInsets();
  const { completeOnboarding } = useSession();
  const advanced = useRef(false);

  const handleEnter = () => {
    if (advanced.current) return;
    advanced.current = true;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    completeOnboarding();
    router.replace('/(tabs)');
  };

  return (
    <Pressable style={styles.root} onPress={handleEnter}>
      {/* Radial light beaming down from the top */}
      <Svg style={styles.glow} width={SCREEN_W} height={GLOW_H} pointerEvents="none">
        <Defs>
          <RadialGradient id="completeGlow" cx="50%" cy="-30%" r="115%">
            <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.36" />
            <Stop offset="18%" stopColor="#FF4FA3" stopOpacity="0.32" />
            <Stop offset="45%" stopColor="#A35CFF" stopOpacity="0.14" />
            <Stop offset="72%" stopColor="#4B54FF" stopOpacity="0.05" />
            <Stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width={SCREEN_W} height={GLOW_H} fill="url(#completeGlow)" />
      </Svg>

      <View
        style={[
          styles.content,
          { paddingTop: insets.top + 120, paddingBottom: insets.bottom + 24 },
        ]}
      >
        <Text style={styles.heading}>
          you're in 👋{'\n'}
          <Text style={styles.headingAccent}>you're on the crew.</Text>
        </Text>

        <Txt variant="body" color={COLORS.textSecondary} style={styles.subtitle}>
          Pick a gate, set your scan mode, and start moving the crowd.
        </Txt>
      </View>

      {/* Tap-to-continue hint */}
      <View style={[styles.hintWrap, { bottom: insets.bottom + SPACING.xl }]} pointerEvents="none">
        <Txt variant="bodySmall" color={COLORS.mutedText}>
          tap anywhere to continue →
        </Txt>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.appBlack },
  glow: { position: 'absolute', top: 0, left: 0 },
  content: { flex: 1, paddingHorizontal: H_PAD, justifyContent: 'flex-start', alignItems: 'flex-start' },
  heading: {
    fontFamily: FONTS.semiBold,
    fontSize: 42,
    color: COLORS.textPrimary,
    lineHeight: 50,
    textAlign: 'left',
  },
  headingAccent: { fontFamily: FONTS.semiBold, fontSize: 42, color: COLORS.neonPink, lineHeight: 50 },
  subtitle: { marginTop: SPACING.lg, maxWidth: 360, lineHeight: 28, fontSize: 18 },
  hintWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
});
