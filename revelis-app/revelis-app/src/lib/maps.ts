import { Linking } from 'react-native';

// Everything needed to point a user at a real place on a map. Built to work with
// whatever a venue actually has: precise coordinates when available, otherwise a
// name/address/city text query that Google Maps resolves on its own.
export interface MapTarget {
  name?: string | null;
  address?: string | null;
  city?: string | null;
  lat?: number | null;
  lng?: number | null;
  /** The exact Google Maps URL the organizer pasted. When present it's opened
   *  verbatim, so directions point at the precise place they pinned. */
  mapsUrl?: string | null;
}

export interface LatLng {
  latitude: number;
  longitude: number;
}

/** True only for a usable coordinate pair. (0,0) is treated as "unset" — it's the
 *  default our mappers fill in when the backend has no real lat/lng. */
export function hasRealCoords(t: Pick<MapTarget, 'lat' | 'lng'>): boolean {
  const { lat, lng } = t;
  return (
    typeof lat === 'number' && typeof lng === 'number' &&
    Number.isFinite(lat) && Number.isFinite(lng) &&
    !(lat === 0 && lng === 0)
  );
}

function textQuery(t: MapTarget): string {
  return [t.name, t.address, t.city].map((s) => s?.trim()).filter(Boolean).join(', ');
}

/** A universal Google Maps "search" link (drops a pin / shows the place). Returns
 *  null if there's nothing to point at. Prefers the organizer's exact pasted URL. */
export function buildMapsUrl(t: MapTarget): string | null {
  if (t.mapsUrl?.trim()) return t.mapsUrl.trim();
  if (hasRealCoords(t)) {
    return `https://www.google.com/maps/search/?api=1&query=${t.lat},${t.lng}`;
  }
  const q = textQuery(t);
  if (!q) return null;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}

/** A universal Google Maps "directions" link (opens turn-by-turn to the place).
 *  Returns null if there's nothing to route to. Prefers the organizer's exact
 *  pasted URL so it opens the precise place they pinned. */
export function buildDirectionsUrl(t: MapTarget): string | null {
  if (t.mapsUrl?.trim()) return t.mapsUrl.trim();
  if (hasRealCoords(t)) {
    return `https://www.google.com/maps/dir/?api=1&destination=${t.lat},${t.lng}`;
  }
  const q = textQuery(t);
  if (!q) return null;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(q)}`;
}

/** Whether we can build any map link at all for this target. */
export function isMappable(t: MapTarget): boolean {
  return buildMapsUrl(t) !== null;
}

/** Open the place in Google Maps (directions by default). These https links hand
 *  off to the Google Maps app when installed, else the browser. Returns false if
 *  there was nothing to open or the OS refused the URL. */
export async function openInMaps(t: MapTarget, mode: 'directions' | 'view' = 'directions'): Promise<boolean> {
  const url = mode === 'directions' ? buildDirectionsUrl(t) : buildMapsUrl(t);
  if (!url) return false;
  try {
    await Linking.openURL(url);
    return true;
  } catch {
    return false;
  }
}

const EARTH_RADIUS_KM = 6371;
const toRad = (deg: number) => (deg * Math.PI) / 180;

/** Great-circle distance between two coordinates, in kilometres. */
export function haversineKm(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.latitude - a.latitude);
  const dLng = toRad(b.longitude - a.longitude);
  const lat1 = toRad(a.latitude);
  const lat2 = toRad(b.latitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return EARTH_RADIUS_KM * 2 * Math.asin(Math.sqrt(h));
}

/** Human distance label, e.g. "850 m away" / "4.2 km away". */
export function formatDistance(km: number): string {
  if (!Number.isFinite(km)) return '';
  if (km < 1) return `${Math.round(km * 1000)} m away`;
  if (km < 10) return `${km.toFixed(1)} km away`;
  return `${Math.round(km)} km away`;
}
