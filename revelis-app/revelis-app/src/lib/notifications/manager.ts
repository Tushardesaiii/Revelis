// Notification manager — the single, app-wide owner of OS notifications.
//
// Scope (deliberately pragmatic, no remote-push infra):
//   • Asks for the OS notification permission, the right way (only on an explicit
//     user action, never silently on cold start).
//   • Schedules ONE recurring local notification — the daily "trending near you"
//     digest — built from the top trending event. Local notifications fire even
//     when the app is closed, which is exactly the "closed notifications" need.
//   • Routes a tapped notification to the relevant event.
//
// Everything here degrades gracefully where notifications aren't fully supported
// (e.g. Expo Go on Android, web): calls no-op instead of throwing.

import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';

// ── Constants ────────────────────────────────────────────────────────────────

const ANDROID_CHANNEL_ID = 'trending';
const DAILY_DIGEST_ID = 'daily-trending-digest';
const ENABLED_KEY = 'notif:enabled';

// When the daily digest fires (local device time). 6pm: people plan evenings out,
// and it's safely outside any reasonable quiet-hours window.
const DIGEST_HOUR = 18;
const DIGEST_MINUTE = 0;

// expo-notifications remote features don't work inside Expo Go; local
// notifications still do, but we guard the few APIs that can throw there.
const isExpoGo = Constants.appOwnership === 'expo';
const supported = Platform.OS === 'ios' || Platform.OS === 'android';

export interface DigestEvent {
  id: string;
  title: string;
  city?: string;
  trendingScore?: number;
}

// ── Foreground handler + Android channel (call once at app start) ────────────

let handlerConfigured = false;

export function configureForegroundHandler(): void {
  if (handlerConfigured || !supported) return;
  handlerConfigured = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      // SDK 54 split the old `shouldShowAlert` into banner + list.
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export async function ensureAndroidChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  try {
    await Notifications.setNotificationChannelAsync(ANDROID_CHANNEL_ID, {
      name: 'Trending events',
      description: 'A daily heads-up about events trending near you.',
      importance: Notifications.AndroidImportance.DEFAULT,
      lightColor: '#FF4FA3',
    });
  } catch {
    // Channel setup is best-effort; never block app start on it.
  }
}

// ── Permission ───────────────────────────────────────────────────────────────

export type PermissionState = 'granted' | 'denied' | 'undetermined' | 'unsupported';

export async function getPermissionState(): Promise<PermissionState> {
  if (!supported) return 'unsupported';
  try {
    const { status } = await Notifications.getPermissionsAsync();
    if (status === 'granted') return 'granted';
    if (status === 'denied') return 'denied';
    return 'undetermined';
  } catch {
    return 'unsupported';
  }
}

// Request the OS permission. Only call this in response to a clear user action
// (a settings toggle, a primer "Turn on" button) — that's the professional
// pattern and keeps the system prompt from being wasted.
export async function requestPermission(): Promise<boolean> {
  if (!supported) return false;
  try {
    const existing = await Notifications.getPermissionsAsync();
    if (existing.status === 'granted') return true;
    // iOS lets a denied app re-request silently returning denied; that's fine.
    const { status } = await Notifications.requestPermissionsAsync({
      ios: { allowAlert: true, allowSound: true, allowBadge: false },
    });
    return status === 'granted';
  } catch {
    return false;
  }
}

// ── Enabled preference (persisted) ───────────────────────────────────────────

export async function isEnabled(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(ENABLED_KEY)) === 'true';
  } catch {
    return false;
  }
}

async function setEnabledFlag(enabled: boolean): Promise<void> {
  try {
    await AsyncStorage.setItem(ENABLED_KEY, enabled ? 'true' : 'false');
  } catch {
    // ignore persistence failures
  }
}

// ── Daily trending digest ────────────────────────────────────────────────────

function buildDigestContent(event: DigestEvent): Notifications.NotificationContentInput {
  const where = event.city ? ` in ${event.city}` : '';
  const hot =
    typeof event.trendingScore === 'number' && event.trendingScore > 0
      ? `${event.trendingScore} people booked this week — `
      : '';
  return {
    title: '🔥 Trending now',
    body: `${hot}${event.title}${where} is heating up. Grab your spot before it sells out.`,
    data: { type: 'trending', eventId: event.id },
    ...(Platform.OS === 'android' ? { channelId: ANDROID_CHANNEL_ID } : {}),
  };
}

// Idempotently (re)schedule the daily digest for the given top event. Replaces
// any previously scheduled digest (same identifier), so calling this on every
// launch just keeps the content fresh. Pass null / disabled to clear it.
export async function syncDailyDigest(topEvent: DigestEvent | null): Promise<void> {
  if (!supported) return;
  // Always clear the previous one first so we never stack duplicates.
  try {
    await Notifications.cancelScheduledNotificationAsync(DAILY_DIGEST_ID);
  } catch {
    // not scheduled yet — fine
  }

  if (!topEvent) return;
  if (!(await isEnabled())) return;
  if ((await getPermissionState()) !== 'granted') return;

  try {
    await Notifications.scheduleNotificationAsync({
      identifier: DAILY_DIGEST_ID,
      content: buildDigestContent(topEvent),
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: DIGEST_HOUR,
        minute: DIGEST_MINUTE,
        ...(Platform.OS === 'android' ? { channelId: ANDROID_CHANNEL_ID } : {}),
      },
    });
  } catch {
    // Scheduling can fail in unsupported runtimes (e.g. Expo Go web) — ignore.
  }
}

export async function cancelDailyDigest(): Promise<void> {
  if (!supported) return;
  try {
    await Notifications.cancelScheduledNotificationAsync(DAILY_DIGEST_ID);
  } catch {
    // ignore
  }
}

// ── Public enable / disable ──────────────────────────────────────────────────

// Turn notifications on: request permission, persist the preference, and schedule
// the digest from the provided top event. Returns the resulting permission grant.
export async function enableNotifications(topEvent: DigestEvent | null): Promise<boolean> {
  const granted = await requestPermission();
  await setEnabledFlag(granted);
  if (granted) {
    await ensureAndroidChannel();
    await syncDailyDigest(topEvent);
  }
  return granted;
}

export async function disableNotifications(): Promise<void> {
  await setEnabledFlag(false);
  await cancelDailyDigest();
}

// ── Tap routing ──────────────────────────────────────────────────────────────

// Wire notification taps to navigation. Handles both the warm case (listener)
// and the cold-start case (app launched by tapping a notification). Returns an
// unsubscribe function. `onOpenEvent` receives the eventId from the payload.
export function registerTapHandler(onOpenEvent: (eventId: string) => void): () => void {
  if (!supported) return () => {};

  const extractEventId = (response: Notifications.NotificationResponse | null) => {
    const data = response?.notification.request.content.data as
      | { eventId?: string }
      | undefined;
    if (data?.eventId) onOpenEvent(data.eventId);
  };

  // Cold start: app opened from a tapped notification.
  Notifications.getLastNotificationResponseAsync()
    .then(extractEventId)
    .catch(() => {});

  // Warm: tapped while running/backgrounded.
  const sub = Notifications.addNotificationResponseReceivedListener(extractEventId);
  return () => sub.remove();
}

export { isExpoGo };
