// Secure session persistence. Access/refresh JWTs live in the OS keychain via
// expo-secure-store (falling back to AsyncStorage where SecureStore is
// unavailable, e.g. web). The non-sensitive user object lives in AsyncStorage
// so session restore can render immediately without a network round-trip.

import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { User } from '@/types';

const ACCESS_KEY = 'revelis_access_token';
const REFRESH_KEY = 'revelis_refresh_token';
const USER_KEY = 'revelis_user';
const ONBOARDED_KEY = 'revelis_onboarded';
const LOCATION_KEY = 'revelis_location';

export interface StoredTokens {
  accessToken: string;
  refreshToken: string;
}

async function setSecure(key: string, value: string): Promise<void> {
  try {
    await SecureStore.setItemAsync(key, value);
  } catch {
    await AsyncStorage.setItem(key, value);
  }
}

async function getSecure(key: string): Promise<string | null> {
  try {
    const value = await SecureStore.getItemAsync(key);
    if (value != null) return value;
  } catch {
    // fall through to AsyncStorage
  }
  return AsyncStorage.getItem(key);
}

async function deleteSecure(key: string): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(key);
  } catch {
    // ignore
  }
  try {
    await AsyncStorage.removeItem(key);
  } catch {
    // ignore
  }
}

export async function setTokens(tokens: StoredTokens): Promise<void> {
  await Promise.all([
    setSecure(ACCESS_KEY, tokens.accessToken),
    setSecure(REFRESH_KEY, tokens.refreshToken),
  ]);
}

export async function getAccessToken(): Promise<string | null> {
  return getSecure(ACCESS_KEY);
}

export async function getRefreshToken(): Promise<string | null> {
  return getSecure(REFRESH_KEY);
}

export async function setStoredUser(user: User): Promise<void> {
  await AsyncStorage.setItem(USER_KEY, JSON.stringify(user));
}

export async function getStoredUser(): Promise<User | null> {
  const raw = await AsyncStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as User;
  } catch {
    return null;
  }
}

// Onboarding completion is a non-sensitive client flag (AsyncStorage). It lets
// a returning, already-onboarded user skip the onboarding flow on app launch
// and land straight on the home tabs.
export async function setOnboardedFlag(value: boolean): Promise<void> {
  if (value) await AsyncStorage.setItem(ONBOARDED_KEY, '1');
  else await AsyncStorage.removeItem(ONBOARDED_KEY);
}

export async function getOnboardedFlag(): Promise<boolean> {
  return (await AsyncStorage.getItem(ONBOARDED_KEY)) === '1';
}

// The user's chosen/detected location is a non-sensitive device preference. We
// persist it so the picked city (and coords, if any) survive an app restart and
// drive the event feed immediately on next launch. Kept separate from the auth
// session so it is NOT wiped on logout.
export interface StoredLocation {
  city: string;
  coords?: { latitude: number; longitude: number } | null;
}

export async function setStoredLocation(loc: StoredLocation): Promise<void> {
  await AsyncStorage.setItem(LOCATION_KEY, JSON.stringify(loc));
}

export async function getStoredLocation(): Promise<StoredLocation | null> {
  const raw = await AsyncStorage.getItem(LOCATION_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as StoredLocation;
  } catch {
    return null;
  }
}

export async function clearSession(): Promise<void> {
  await Promise.all([
    deleteSecure(ACCESS_KEY),
    deleteSecure(REFRESH_KEY),
    AsyncStorage.removeItem(USER_KEY),
    AsyncStorage.removeItem(ONBOARDED_KEY),
  ]);
}
