import React, { useRef } from 'react';
import { View, StyleSheet, Dimensions, Pressable } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { router } from 'expo-router';
import * as haptics from '@/lib/haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, RadialGradient, Stop, Rect } from 'react-native-svg';
import { useAuthStore } from '@/stores/auth.store';
import { IconBack } from '@/components/icons';
import { COLORS, SPACING, FONTS } from '@/constants/theme';
import * as rs from '@/lib/responsive';

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window');
const H_PAD = 24;
const GLOW_H = Math.round(SCREEN_H * 0.66);

type Part = { text: string; hl?: boolean };

function buildSubtitle(city?: string, interests?: string[]): Part[] {
  const cityLabel = city || 'your city';
  const vibes =
    interests && interests.length > 0
      ? interests
          .slice(0, 3)
          .map((i) => i.charAt(0).toUpperCase() + i.slice(1))
          .join(', ')
      : null;

  if (vibes) {
    return [
      { text: "we've tuned your " },
      { text: cityLabel, hl: true },
      { text: ' feed around ' },
      { text: vibes, hl: true },
      { text: '.\nyour next night out is already waiting.' },
    ];
  }
  return [
    { text: "we've curated your " },
    { text: cityLabel, hl: true },
    { text: ' feed with the best events near you. let’s get into it.' },
  ];
}

export default function CompleteScreen() {
  const insets = useSafeAreaInsets();
  const { user, city, interests, completeOnboarding } = useAuthStore();
  const advanced = useRef(false);

  const firstName = (user?.name ?? 'there').split(' ')[0].toLowerCase();
  const subtitleParts = buildSubtitle(city, interests);

  const handleEnter = () => {
    if (advanced.current) return;
    advanced.current = true;
    haptics.success();
    completeOnboarding();
    router.replace('/(auth)/splash');
  };

  return (
    <Pressable style={styles.root} onPress={handleEnter}>
      {/* Radial light beaming down from the top-notch center */}
      <Svg
        style={styles.glow}
        width={SCREEN_W}
        height={GLOW_H}
        pointerEvents="none"
      >
        <Defs>
          <RadialGradient id="topGlow" cx="50%" cy="-30%" r="115%">
            <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.40" />
            <Stop offset="18%" stopColor="#FF4FA3" stopOpacity="0.36" />
            <Stop offset="45%" stopColor="#A35CFF" stopOpacity="0.16" />
            <Stop offset="72%" stopColor="#4B54FF" stopOpacity="0.05" />
            <Stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width={SCREEN_W} height={GLOW_H} fill="url(#topGlow)" />
      </Svg>

      {/* Back */}
      <Pressable
        style={[styles.backBtn, { top: insets.top + SPACING.sm }]}
        onPress={() => router.back()}
        hitSlop={{ top: rs.ms(10), bottom: rs.ms(10), left: rs.ms(10), right: rs.ms(10) }}
        accessibilityRole="button"
        accessibilityLabel="Go back"
      >
        <IconBack size={rs.ms(24)} color={COLORS.textPrimary} />
      </Pressable>

      <View
        style={[
          styles.content,
          { paddingTop: insets.top + 120, paddingBottom: insets.bottom + 24 },
        ]}
      >
        <Text style={styles.heading}>
          hey {firstName} 👋{'\n'}
          <Text style={styles.headingAccent}>you're in.</Text>
        </Text>

        <Text style={styles.subtitle}>
          {subtitleParts.map((p, i) => (
            <Text key={i} style={p.hl ? styles.subtitleHl : undefined}>
              {p.text}
            </Text>
          ))}
        </Text>
      </View>

      {/* Tap-to-continue hint pinned bottom center */}
      <View
        style={[styles.hintWrap, { bottom: insets.bottom + SPACING.xl }]}
        pointerEvents="none"
      >
        <Text style={styles.hint}>tap anywhere to continue →</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.appBlack },
  glow: { position: 'absolute', top: 0, left: 0 },
  backBtn: {
    position: 'absolute',
    left: H_PAD,
    width: rs.ms(44),
    height: rs.ms(44),
    justifyContent: 'center',
    zIndex: 10,
  },
  content: {
    flex: 1,
    paddingHorizontal: H_PAD,
    justifyContent: 'flex-start',
    alignItems: 'flex-start',
  },
  heading: {
    fontFamily: FONTS.semiBold,
    fontSize: rs.fs(46),
    color: COLORS.textPrimary,
    lineHeight: rs.fs(54),
    textAlign: 'left',
  },
  headingAccent: {
    fontFamily: FONTS.semiBold,
    fontSize: rs.fs(46),
    color: COLORS.neonPink,
    lineHeight: rs.fs(54),
  },
  subtitle: {
    fontFamily: FONTS.regular,
    fontSize: rs.fs(20),
    color: COLORS.textSecondary,
    textAlign: 'left',
    lineHeight: rs.fs(30),
    marginTop: SPACING.lg,
    maxWidth: rs.ms(360),
  },
  subtitleHl: {
    fontFamily: FONTS.medium,
    color: COLORS.white,
  },
  hintWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  hint: {
    fontFamily: FONTS.medium,
    fontSize: rs.fs(14),
    color: COLORS.mutedText,
  },
});
