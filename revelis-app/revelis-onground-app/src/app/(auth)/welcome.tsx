import React from 'react';
import { Image, ImageBackground, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { OnboardingButton, Txt } from '@/components/kit';
import { COLORS, FONTS, HOLO_SHIMMER, SPACING } from '@/theme';

export default function WelcomeScreen() {
  const insets = useSafeAreaInsets();

  return (
    <ImageBackground
      source={require('../../../assets/images/onboarding-bg.png')}
      style={styles.root}
      resizeMode="contain"
    >
      {/* Dark overlay so the hero text + CTA stay legible */}
      <LinearGradient
        colors={['transparent', 'rgba(0,0,0,0.25)', 'rgba(0,0,0,0.75)', '#000000']}
        locations={[0, 0.45, 0.72, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      {/* Logo */}
      <View style={[styles.logoWrap, { top: insets.top + 48 }]}>
        <Image
          source={require('../../../assets/images/app-logo.png')}
          style={styles.logo}
          resizeMode="contain"
        />
      </View>

      {/* Bottom block */}
      <View style={styles.flex}>
        <View style={styles.spacer} />
        <View style={[styles.bottom, { paddingBottom: insets.bottom + 28 }]}>
          <Text style={styles.heroLine1}>Run the gates.</Text>
          <Text style={styles.heroLine2}>Own the night.</Text>

          <Txt variant="body" color={COLORS.textSecondary} style={styles.tagline}>
            Scan tickets, track occupancy and keep every entry moving — built for
            the Revelis ground crew.
          </Txt>

          <View style={styles.gap} />

          <OnboardingButton
            label="Get Started"
            onPress={() => router.push('/(auth)/login')}
            colors={HOLO_SHIMMER}
          />
        </View>
      </View>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.appBlack },
  logoWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  logo: { width: 72, height: 72 },
  flex: { flex: 1 },
  spacer: { flex: 1 },
  bottom: { paddingHorizontal: SPACING.xl },
  heroLine1: {
    fontFamily: FONTS.semiBold,
    fontSize: 40,
    color: COLORS.textPrimary,
    lineHeight: 48,
  },
  heroLine2: {
    fontFamily: FONTS.semiBold,
    fontSize: 40,
    color: COLORS.neonPink,
    lineHeight: 48,
  },
  tagline: { marginTop: SPACING.md, maxWidth: 340 },
  gap: { height: 36 },
});
