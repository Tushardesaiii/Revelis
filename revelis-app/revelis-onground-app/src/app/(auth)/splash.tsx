import React, { useEffect } from 'react';
import { ImageBackground, StyleSheet } from 'react-native';
import { router } from 'expo-router';

import { COLORS } from '@/theme';

const DURATION = 2000;

/** Full-screen branded splash — mirrors the revelis-app splash, then hands
 *  off to the welcome screen. */
export default function SplashScreen() {
  useEffect(() => {
    const t = setTimeout(() => router.replace('/(auth)/welcome'), DURATION);
    return () => clearTimeout(t);
  }, []);

  return (
    <ImageBackground
      source={require('../../../assets/images/splash-screen.png')}
      style={styles.container}
      resizeMode="cover"
    />
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.appBlack,
  },
});
