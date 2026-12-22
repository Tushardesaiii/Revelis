import React from 'react';
import { View, Pressable, StyleSheet, Image, ImageBackground } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as haptics from '@/lib/haptics';
import { COLORS, FONTS } from '@/constants/theme';
import OnboardingButton from '@/components/ui/OnboardingButton';
import { useAuthStore } from '@/stores/auth.store';
import * as rs from '@/lib/responsive';

export default function WelcomeScreen() {
  const insets = useSafeAreaInsets();
  const { isAuthenticated } = useAuthStore();

  const handleGetStarted = () => {
    if (isAuthenticated) {
      router.push('/(auth)/profile-details');
    } else {
      router.push('/(auth)/login');
    }
  };

  return (
    <ImageBackground
      source={require('../../../assets/onboarding-bg.png')}
      style={styles.root}
      resizeMode="contain"
    >
      {/* Dark overlay — lighter so bg image shows through more */}
      <LinearGradient
        colors={['transparent', 'rgba(0,0,0,0.25)', 'rgba(0,0,0,0.75)', '#000000']}
        locations={[0, 0.45, 0.72, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      {/* Logo inside neon arch */}
      <View style={[styles.logoWrap, { top: insets.top + 48 }]}>
        <Image
          source={require('../../../assets/app-logo.png')}
          style={styles.logo}
          resizeMode="contain"
        />
      </View>

      {/* Full-height flex container */}
      <View style={styles.flex}>
        <View style={styles.spacer} />

        {/* Bottom section */}
        <View style={[styles.bottom, { paddingBottom: insets.bottom + 28 }]}>

          {/* Hero text */}
          <Text style={styles.heroLine1}>Discover events</Text>
          <Text style={styles.heroLine2}>made for you.</Text>

          <View style={styles.gap} />

          <OnboardingButton label="Get Started" onPress={handleGetStarted} />

        </View>
      </View>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.appBlack,
  },
  logoWrap: {
    position: 'absolute',
    left: 0, right: 0,
    alignItems: 'center',
  },
  logo: {
    width: rs.ms(72),
    height: rs.ms(72),
  },
  flex: {
    flex: 1,
  },
  spacer: {
    flex: 1,
  },
  bottom: {
    paddingHorizontal: rs.ms(24),
  },
  heroLine1: {
    fontFamily: FONTS.semiBold,
    fontSize: rs.fs(38),
    color: COLORS.textPrimary,
    lineHeight: rs.fs(46),
  },
  heroLine2: {
    fontFamily: FONTS.semiBold,
    fontSize: rs.fs(38),
    color: COLORS.neonPink,
    lineHeight: rs.fs(46),
  },
  gap: {
    height: rs.ms(100),
  },
  loginRow: {
    alignItems: 'center',
    paddingVertical: rs.ms(8),
    marginTop: rs.ms(6),
  },
  loginText: {
    fontFamily: FONTS.regular,
    fontSize: rs.fs(14),
    color: 'rgba(255,255,255,0.6)',
  },
  loginLink: {
    fontFamily: FONTS.medium,
    color: 'rgba(255,255,255,0.5)',
    textDecorationLine: 'underline',
    textDecorationColor: 'rgba(255,255,255,0.6)',
  },
});
