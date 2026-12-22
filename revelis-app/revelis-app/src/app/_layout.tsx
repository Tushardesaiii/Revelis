import '../../global.css';
import React, { useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { Stack, useSegments, useRouter, useRootNavigationState } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import {
  Poppins_400Regular,
  Poppins_500Medium,
  Poppins_600SemiBold,
  Poppins_700Bold,
} from '@expo-google-fonts/poppins';
import { COLORS } from '@/constants/theme';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { useAuthStore } from '@/stores/auth.store';
import * as notif from '@/lib/notifications/manager';
import { useNotificationPrefs } from '@/stores/notificationPrefs.store';
import { QueryProvider } from '@/lib/query/QueryProvider';
import { queryClient } from '@/lib/query/queryClient';
import { eventKeys, eventsApi, ALL_EVENTS_PAGE_SIZE } from '@/features/events';
import { getPublicOrganizers } from '@/features/organizers';
import { getArtists } from '@/features/artists';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  // Atomic selectors, NOT `useAuthStore()`. A bare store call subscribes this
  // component to the whole auth slice, so every `isLoading` flip during login /
  // OTP / profile-update / restoreSession re-rendered the entire navigator and
  // everything under it. Each field below re-renders only when that field
  // changes; the action ref is stable for the life of the store.
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const onboarded = useAuthStore((s) => s.onboarded);
  const hydrated = useAuthStore((s) => s.hydrated);
  const restoreSession = useAuthStore((s) => s.restoreSession);
  const city = useAuthStore((s) => s.city);
  const user = useAuthStore((s) => s.user);
  const segments = useSegments();
  const router = useRouter();
  const navigationState = useRootNavigationState();

  const [fontsLoaded] = useFonts({
    Poppins_400Regular,
    Poppins_500Medium,
    Poppins_600SemiBold,
    Poppins_700Bold,
  });

  const [dataLoaded, setDataLoaded] = useState(false);

  useEffect(() => {
    restoreSession();
  }, []);

  // Notification system: configure how foreground notifications display, ensure
  // the Android channel exists, hydrate the saved preference, and route taps to
  // the relevant event. Cleanup removes the tap listener on unmount.
  useEffect(() => {
    notif.configureForegroundHandler();
    notif.ensureAndroidChannel();
    useNotificationPrefs.getState().hydrate();
    const unsubscribe = notif.registerTapHandler((eventId) => {
      router.push(`/event/${eventId}` as any);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!navigationState?.key) return;
    // Wait for the session to hydrate before routing. Until then the index route
    // shows the brand loader, so an authenticated user never flashes an auth
    // screen on the way to Home.
    if (!hydrated) return;

    const inAuthGroup = segments[0] === '(auth)';
    const onIndex = (segments as string[]).length === 0; // the launch route, "/"

    // Defer the redirect to the next tick to ensure the Stack navigator has fully mounted.
    const timer = setTimeout(() => {
      // Every cold boot goes through the branded splash, whoever is (or isn't)
      // signed in — it is the first thing anyone sees of the product. The splash
      // screen works out its own destination (Home when signed in & onboarded,
      // otherwise Welcome), so routing it here needs no branch of its own.
      if (onIndex) {
        router.replace('/(auth)/splash');
        return;
      }

      if (!isAuthenticated) {
        // Not signed in → the welcome banner (unless already in the auth flow).
        if (!inAuthGroup) router.replace('/(auth)/welcome');
      } else if (!onboarded) {
        // Signed in but onboarding unfinished → resume it via welcome. Stay put while the
        // user is moving through the auth/onboarding screens.
        if (!inAuthGroup) router.replace('/(auth)/welcome');
      } else {
        // Signed in & onboarded → Home, but never yank them off a real content
        // screen. Exceptions: interest-dna (Profile edit) and the splash itself,
        // which must be left alone to finish and route on its own.
        const editingInterests = segments[1] === 'interest-dna';
        const onSplash = segments[1] === 'splash';
        if (inAuthGroup && !editingInterests && !onSplash) {
          router.replace('/(tabs)/home');
        }
      }
    }, 1);

    return () => clearTimeout(timer);
  }, [isAuthenticated, onboarded, hydrated, segments, navigationState?.key]);

  useEffect(() => {
    if (!hydrated) return;

    if (!isAuthenticated) {
      setDataLoaded(true);
      return;
    }

    let active = true;

    const prefetchHomeData = async () => {
      try {
        const prefetchPromises = [
          queryClient.prefetchQuery({
            queryKey: eventKeys.featured(city),
            queryFn: () => eventsApi.featured(city),
          }),
          queryClient.prefetchQuery({
            queryKey: eventKeys.trending(city),
            queryFn: () => eventsApi.trending(city),
          }),
          queryClient.prefetchQuery({
            queryKey: eventKeys.recommended(city, user?.id),
            queryFn: () =>
              user?.id ? eventsApi.recommended(city, user?.id) : Promise.resolve([]),
          }),
          queryClient.prefetchInfiniteQuery({
            queryKey: eventKeys.list(city),
            queryFn: ({ pageParam }) => eventsApi.page(city, pageParam, ALL_EVENTS_PAGE_SIZE),
            initialPageParam: 0,
          }),
          queryClient.prefetchQuery({
            queryKey: ['organizers', 'list'],
            queryFn: getPublicOrganizers,
          }),
          queryClient.prefetchQuery({
            queryKey: ['artists', 'list', 20],
            queryFn: () => getArtists(20),
          }),
        ];

        const timeoutPromise = new Promise((resolve) => setTimeout(resolve, 1500));

        await Promise.race([
          Promise.allSettled(prefetchPromises),
          timeoutPromise,
        ]);
      } catch (err) {
        console.error('Error prefetching data for home screen:', err);
      } finally {
        if (active) {
          setDataLoaded(true);
        }
      }
    };

    prefetchHomeData();

    return () => {
      active = false;
    };
  }, [hydrated, isAuthenticated, city, user?.id]);

  useEffect(() => {
    // Hide native splash once fonts are ready, auth is hydrated, and data preloading has finished
    const isReadyToHide = fontsLoaded && hydrated && (!isAuthenticated || dataLoaded);
    if (isReadyToHide) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, hydrated, isAuthenticated, dataLoaded]);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ErrorBoundary>
        <QueryProvider>
        <SafeAreaProvider>
          <StatusBar style="light" />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: COLORS.appBlack },
            animation: 'slide_from_right',
          }}
        >
          <Stack.Screen name="index" />
          <Stack.Screen name="(auth)" />
          <Stack.Screen name="(tabs)" />
          <Stack.Screen
            name="edit-profile"
            options={{
              presentation: 'modal',
              animation: 'slide_from_bottom',
            }}
          />
          <Stack.Screen
            name="search"
            options={{
              presentation: 'modal',
              animation: 'slide_from_bottom',
            }}
          />
          <Stack.Screen
            name="location"
            options={{
              presentation: 'modal',
              animation: 'slide_from_bottom',
            }}
          />
          <Stack.Screen name="event/[id]" />
          <Stack.Screen name="event/match-score" />
          <Stack.Screen name="event/whos-going" />
          <Stack.Screen
            name="event/stories"
            options={{ animation: 'fade' }}
          />
          <Stack.Screen name="social/chat" />
          <Stack.Screen name="social/garba-buddy" />
          <Stack.Screen name="vibes/select" />
          <Stack.Screen name="vibes/onboarding" />
          <Stack.Screen name="vibes/partner" />
          <Stack.Screen name="vibes/group" />
          <Stack.Screen name="vibes/chat" />
          <Stack.Screen name="event/pass-select" />
          <Stack.Screen name="event/multi-night" />
          <Stack.Screen name="event/parking" />
          <Stack.Screen name="event/venue-map" />
          <Stack.Screen name="event/accessibility" />
          <Stack.Screen name="event/checkout" />
          <Stack.Screen
            name="confirmation"
            options={{ gestureEnabled: false }}
          />
          <Stack.Screen name="event/gallery" />
          <Stack.Screen name="event/whats-next" />
          <Stack.Screen name="event/refund" />
          <Stack.Screen name="safety/index" />
          <Stack.Screen name="safety/live-map" />
          <Stack.Screen
            name="notifications"
            options={{
              presentation: 'modal',
              animation: 'slide_from_bottom',
            }}
          />
          {/*
            Not `presentation: 'modal'` — this screen hosts its own
            bottom-sheet overlay (the Add Coins amount input) which does its
            own manual Keyboard-listener-driven lift. Under a native modal
            presentation, the OS's own keyboard handling for the modal host
            and that manual lift compete, and the resulting layout thrash was
            making Android's IME drop the keyboard almost immediately after
            opening. event/checkout and event/refund (which also have text
            inputs) are plain pushed screens for the same reason.
          */}
          <Stack.Screen
            name="wallet"
            options={{
              animation: 'slide_from_bottom',
            }}
          />
          <Stack.Screen name="organizer/create-event" />
          <Stack.Screen name="organizer/marketing" />
          <Stack.Screen name="organizer/demand-prediction" />
          <Stack.Screen name="organizer/dynamic-pricing" />
          <Stack.Screen name="organizer/analytics" />
          <Stack.Screen name="organizer/payout" />
          <Stack.Screen name="organizer/reconciliation" />
          <Stack.Screen name="organizer/attendees" />
          <Stack.Screen name="organizer/fraud-control" />
          <Stack.Screen name="organizer/[name]" />
          <Stack.Screen name="artist/[name]" />
        </Stack>
        </SafeAreaProvider>
        </QueryProvider>
      </ErrorBoundary>
    </GestureHandlerRootView>
  );
}
