// Persistence engines for Zustand's `persist` middleware.
//
// Split by sensitivity (the chosen strategy):
//   • asyncJSONStorage  — non-sensitive client/UI state (onboarding, prefs,
//     recent searches, theme). Backed by AsyncStorage; works in Expo Go.
//   • secureJSONStorage — small sensitive blobs. Backed by expo-secure-store
//     (encrypted). Note SecureStore has a ~2KB-per-key practical limit, so use
//     it only for tokens/secrets, never large objects.
//
// Server data is NEVER persisted here — that lives in the TanStack Query cache
// (see lib/query). Zustand persists client state only.

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { createJSONStorage, type StateStorage } from 'zustand/middleware';

const asyncStorageEngine: StateStorage = {
  getItem: (name) => AsyncStorage.getItem(name),
  setItem: (name, value) => AsyncStorage.setItem(name, value),
  removeItem: (name) => AsyncStorage.removeItem(name),
};

const secureStorageEngine: StateStorage = {
  getItem: (name) => SecureStore.getItemAsync(name),
  setItem: (name, value) => SecureStore.setItemAsync(name, value),
  removeItem: (name) => SecureStore.deleteItemAsync(name),
};

export const asyncJSONStorage = () => createJSONStorage(() => asyncStorageEngine);
export const secureJSONStorage = () => createJSONStorage(() => secureStorageEngine);
