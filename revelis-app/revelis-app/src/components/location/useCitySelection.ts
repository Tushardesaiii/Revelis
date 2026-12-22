import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, Linking, Platform } from 'react-native';
import { router } from 'expo-router';
import * as haptics from '@/lib/haptics';
import { useAuthStore } from '@/stores/auth.store';
import { searchCities } from '@/constants/cities';
import { POPULAR_CITIES } from './layout';
import type { CityItem } from './CityGrid';

export type CitySelectionMode = 'onboarding' | 'change';

type Coords = { latitude: number; longitude: number } | null;
type DetectStatus = 'idle' | 'detecting' | 'denied' | 'unavailable';

const eq = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

// All city-selection state, geolocation and navigation live here so the screen
// component stays purely presentational. Returns everything the UI binds to.
export function useCitySelection(mode: CitySelectionMode) {
  const isChangeMode = mode === 'change';
  const { city: storeCity, setCity, detectLocation } = useAuthStore();

  const [query, setQuery] = useState('');
  const [selectedCity, setSelectedCity] = useState((storeCity || '').trim());
  const [usingLive, setUsingLive] = useState(false);
  const [detectedCity, setDetectedCity] = useState<string | null>(null);
  const [detectedCoords, setDetectedCoords] = useState<Coords>(null);
  const [detectStatus, setDetectStatus] = useState<DetectStatus>('idle');
  const userPickedRef = useRef(false);

  const finish = useCallback(
    (cityName: string, coords: Coords) => {
      setCity(cityName, coords);
      setTimeout(() => {
        if (isChangeMode) router.canGoBack() ? router.back() : router.replace('/(tabs)/home');
        else router.push('/(auth)/complete');
      }, 150);
    },
    [isChangeMode, setCity],
  );

  const handleSelectCity = useCallback(
    (cityName: string) => {
      haptics.tap();
      userPickedRef.current = true;
      setSelectedCity(cityName);
      setUsingLive(false);
      setQuery('');
      Keyboard.dismiss();
      finish(cityName, null);
    },
    [finish],
  );

  const selectGps = useCallback(
    (cityName: string, coords: Coords) => {
      haptics.tap();
      userPickedRef.current = true;
      setSelectedCity(cityName);
      setUsingLive(true);
      setQuery('');
      Keyboard.dismiss();
      finish(cityName, coords);
    },
    [finish],
  );

  // Auto-detect on mount; pre-select the live location unless the user already has
  // a different saved city (change mode).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      setDetectStatus('detecting');
      const result = await detectLocation(false);
      if (cancelled) return;
      if (result.ok) {
        setDetectedCity(result.city);
        setDetectedCoords(result.coords);
        setDetectStatus('idle');
        if (!userPickedRef.current && (!isChangeMode || eq(storeCity, result.city))) {
          setSelectedCity(result.city);
          setUsingLive(true);
        }
      } else {
        setDetectStatus(result.reason);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onLivePress = useCallback(async () => {
    haptics.tap();
    if (detectStatus === 'denied') return Linking.openSettings();
    if (detectedCity) return selectGps(detectedCity, detectedCoords);
    setDetectStatus('detecting');
    const result = await detectLocation(false);
    if (result.ok) {
      setDetectedCity(result.city);
      setDetectedCoords(result.coords);
      selectGps(result.city, result.coords);
    } else {
      setDetectStatus(result.reason);
    }
  }, [detectStatus, detectedCity, detectedCoords, detectLocation, selectGps]);

  const handleBack = useCallback(() => {
    haptics.tap();
    if (router.canGoBack()) router.back();
    else router.replace(isChangeMode ? '/(tabs)/home' : '/(auth)/interest-dna');
  }, [isChangeMode]);

  const isSearching = query.trim().length > 0;

  const cities = useMemo<CityItem[]>(() => {
    if (isSearching) return searchCities(query);
    const list = [...POPULAR_CITIES];
    if (!usingLive && selectedCity && !list.some((c) => eq(c.name, selectedCity))) {
      const match = searchCities(selectedCity, 1);
      list.unshift({ name: selectedCity, state: match[0]?.state ?? 'Selected' });
    }
    return list;
  }, [isSearching, query, selectedCity, usingLive]);

  const liveSubtitle =
    detectStatus === 'detecting' ? 'Finding you…'
      : detectedCity ? `${detectedCity} · detected`
      : detectStatus === 'denied' ? (Platform.OS === 'ios' ? 'Turn on in Settings' : 'Enable in Settings')
      : detectStatus === 'unavailable' ? 'Tap to try again'
      : 'Tap to detect automatically';

  return {
    query,
    setQuery,
    cities,
    isSearching,
    usingLive,
    detecting: detectStatus === 'detecting',
    liveSubtitle,
    highlightedCity: usingLive ? '' : selectedCity,
    handleSelectCity,
    onLivePress,
    handleBack,
  };
}
