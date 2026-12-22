import React, { useEffect, useState } from 'react';
import { View, StyleSheet, ActivityIndicator, ImageBackground } from 'react-native';
import { router } from 'expo-router';
import { COLORS } from '@/constants/theme';
import { fetchSplashConfig, type SplashConfig } from '@/services/mock/splash.mock';
import { useAuthStore } from '@/stores/auth.store';

export default function SplashScreen() {
  const [config, setConfig] = useState<SplashConfig | null>(null);
  const { isAuthenticated, onboarded } = useAuthStore();
  const target = (isAuthenticated && onboarded) ? '/(tabs)/home' : '/(auth)/welcome';

  useEffect(() => {
    fetchSplashConfig().then(setConfig);
  }, []);

  if (!config) {
    return (
      <View style={styles.container}>
        <ActivityIndicator color={COLORS.neonPink} />
      </View>
    );
  }

  if (config.imageUrl) {
    return <RemoteImageSplash url={config.imageUrl} bgColor={config.bgColor} duration={config.duration} target={target} />;
  }

  if (config.localImage) {
    return <LocalImageSplash source={config.localImage} bgColor={config.bgColor} duration={config.duration} target={target} />;
  }

  return <FallbackSplash bgColor={config.bgColor} duration={config.duration} target={target} />;
}

function RemoteImageSplash({ url, bgColor, duration, target }: { url: string; bgColor: string; duration: number; target: string }) {
  useEffect(() => {
    const t = setTimeout(() => router.replace(target as any), duration);
    return () => clearTimeout(t);
  }, [target, duration]);

  return (
    <ImageBackground source={{ uri: url }} style={[styles.container, { backgroundColor: bgColor }]} resizeMode="cover" />
  );
}

function LocalImageSplash({ source, bgColor, duration, target }: { source: number; bgColor: string; duration: number; target: string }) {
  useEffect(() => {
    const t = setTimeout(() => router.replace(target as any), duration);
    return () => clearTimeout(t);
  }, [target, duration]);

  return (
    <ImageBackground source={source} style={[styles.container, { backgroundColor: bgColor }]} resizeMode="cover" />
  );
}

function FallbackSplash({ bgColor, duration, target }: { bgColor: string; duration: number; target: string }) {
  useEffect(() => {
    const t = setTimeout(() => router.replace(target as any), duration);
    return () => clearTimeout(t);
  }, [target, duration]);

  return <View style={[styles.container, { backgroundColor: bgColor }]} />;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.appBlack,
  },
});
