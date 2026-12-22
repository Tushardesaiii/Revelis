import React, { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { Stack, useRouter, useSegments } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import {
  Poppins_400Regular,
  Poppins_500Medium,
  Poppins_600SemiBold,
} from '@expo-google-fonts/poppins';

import { GroundStoreProvider } from '@/store/ground-store';
import { SessionProvider, useSession } from '@/store/session-store';
import { COLORS } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Poppins_400Regular,
    Poppins_500Medium,
    Poppins_600SemiBold,
  });

  useEffect(() => {
    if (fontsLoaded) {
      SplashScreen.hideAsync().catch(() => {});
    } else {
      const t = setTimeout(() => SplashScreen.hideAsync().catch(() => {}), 600);
      return () => clearTimeout(t);
    }
  }, [fontsLoaded]);

  return (
    <SessionProvider>
      <GroundStoreProvider>
        <SafeAreaProvider>
          <StatusBar style="light" />
          <RootNavigator />
        </SafeAreaProvider>
      </GroundStoreProvider>
    </SessionProvider>
  );
}

/**
 * Gates the app behind onboarding. Until a staff member finishes the
 * (auth) flow we keep them inside it; once onboarded they land on the
 * gate-ops tabs and can't bounce back into onboarding.
 */
function RootNavigator() {
  const { onboarded } = useSession();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    const inAuthGroup = segments[0] === '(auth)';
    if (!onboarded && !inAuthGroup) {
      router.replace('/(auth)/splash');
    } else if (onboarded && inAuthGroup) {
      router.replace('/(tabs)');
    }
  }, [onboarded, segments]);

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: COLORS.appBlack },
        animation: 'slide_from_right',
      }}
    >
      <Stack.Screen name="(auth)" />
      <Stack.Screen name="(tabs)" />
      <Stack.Screen
        name="scan-result"
        options={{ presentation: 'transparentModal', animation: 'fade' }}
      />
      <Stack.Screen
        name="gate-select"
        options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
      />
      <Stack.Screen name="ticket/[code]" options={{ animation: 'slide_from_bottom' }} />
    </Stack>
  );
}
