import type * as LocationTypes from 'expo-location';

// A lightweight foreground-location helper. The goal is a fast, cheap city
// detection — we never spin up high-accuracy GPS. We prefer the OS's cached
// last-known fix (instant, no radio) and only fall back to a single low-accuracy
// read when there's nothing cached.

// expo-location is loaded lazily and defensively. If the native module isn't in
// the running binary (e.g. a dev client built before it was added), a top-level
// `import` would throw and crash every screen that transitively imports this.
// A guarded require degrades gracefully instead: detection just reports
// "unavailable" and the user picks a city manually.
let cached: typeof LocationTypes | null | undefined;
function loadLocation(): typeof LocationTypes | null {
  if (cached !== undefined) return cached;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    cached = require('expo-location') as typeof LocationTypes;
  } catch {
    cached = null;
  }
  return cached;
}

export interface DetectedLocation {
  city: string;
  region: string | null;
  country: string | null;
  coords: { latitude: number; longitude: number };
}

export type PermissionOutcome = 'granted' | 'denied' | 'error';

/** Ask for foreground location permission. Returns a coarse outcome. */
export async function requestLocationPermission(): Promise<PermissionOutcome> {
  const Location = loadLocation();
  if (!Location) return 'error';
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    return status === Location.PermissionStatus.GRANTED ? 'granted' : 'denied';
  } catch {
    return 'error';
  }
}

/** Current permission status without prompting. */
export async function getLocationPermission(): Promise<PermissionOutcome> {
  const Location = loadLocation();
  if (!Location) return 'error';
  try {
    const { status } = await Location.getForegroundPermissionsAsync();
    return status === Location.PermissionStatus.GRANTED ? 'granted' : 'denied';
  } catch {
    return 'error';
  }
}

/** Pull the best available city label out of a reverse-geocode result. */
function pickCity(place: LocationTypes.LocationGeocodedAddress | undefined): string | null {
  if (!place) return null;
  return (
    place.city ||
    place.subregion ||
    place.district ||
    place.region ||
    null
  );
}

/**
 * Detect the user's city. Assumes permission is already granted (call
 * requestLocationPermission first). Returns null if no fix or geocode is
 * available. Never throws.
 */
export async function detectLocation(): Promise<DetectedLocation | null> {
  const Location = loadLocation();
  if (!Location) return null;
  try {
    // 1) Cached fix first — instant and battery-free.
    let position = await Location.getLastKnownPositionAsync({
      maxAge: 5 * 60 * 1000, // accept a fix up to 5 min old
      requiredAccuracy: 5000, // metres — coarse is fine for a city
    });

    // 2) Nothing cached → one low-accuracy read, capped so we never hang if the
    //    GPS/network is slow (keeps the flow snappy; the user can pick manually).
    if (!position) {
      position = await Promise.race([
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low }),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 8000)),
      ]);
    }
    if (!position) return null;

    const { latitude, longitude } = position.coords;

    let place: LocationTypes.LocationGeocodedAddress | undefined;
    try {
      const results = await Location.reverseGeocodeAsync({ latitude, longitude });
      place = results[0];
    } catch {
      // Reverse geocoding can be unavailable (e.g. no network / no provider).
      // We still return coords so callers aren't left empty-handed.
    }

    const city = pickCity(place);
    if (!city) {
      return { city: '', region: null, country: null, coords: { latitude, longitude } };
    }

    return {
      city,
      region: place?.region ?? null,
      country: place?.country ?? null,
      coords: { latitude, longitude },
    };
  } catch {
    return null;
  }
}
