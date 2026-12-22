// Parse a latitude/longitude out of whatever an organizer pastes into the
// "Google Maps link or coordinates" field. We support the common Google Maps URL
// shapes plus a plain "lat, lng" pair, so they can just copy from the address bar
// or the "share" sheet without needing an API key or a map widget.

export interface LatLng {
  latitude: number;
  longitude: number;
}

function inRange(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) && Number.isFinite(lng) &&
    lat >= -90 && lat <= 90 &&
    lng >= -180 && lng <= 180 &&
    !(lat === 0 && lng === 0)
  );
}

/**
 * Extract coordinates from a Google Maps URL or a bare "lat,lng" string.
 * Handles:
 *   - .../@23.0225,72.5714,15z            (map centre)
 *   - ...!3d23.0225!4d72.5714             (place marker)
 *   - ?q=23.0225,72.5714 / ?query=... / ?ll=... / ?destination=...
 *   - "23.0225, 72.5714"                  (plain pair)
 * Returns null when nothing valid is found.
 */
export function parseLatLng(input: string): LatLng | null {
  const s = input.trim();
  if (!s) return null;

  const tryPair = (latStr: string, lngStr: string): LatLng | null => {
    const lat = Number(latStr);
    const lng = Number(lngStr);
    return inRange(lat, lng) ? { latitude: lat, longitude: lng } : null;
  };

  // !3d<lat>!4d<lng> — the precise place marker in a full Maps URL.
  const marker = s.match(/!3d(-?\d+\.?\d*)!4d(-?\d+\.?\d*)/);
  if (marker) {
    const hit = tryPair(marker[1], marker[2]);
    if (hit) return hit;
  }

  // @<lat>,<lng> — the map centre in a Maps URL.
  const at = s.match(/@(-?\d+\.?\d*),(-?\d+\.?\d*)/);
  if (at) {
    const hit = tryPair(at[1], at[2]);
    if (hit) return hit;
  }

  // q= / query= / ll= / destination= parameters.
  const param = s.match(/[?&](?:q|query|ll|destination)=(-?\d+\.?\d*),(-?\d+\.?\d*)/);
  if (param) {
    const hit = tryPair(param[1], param[2]);
    if (hit) return hit;
  }

  // Bare "lat, lng".
  const pair = s.match(/^\s*(-?\d+\.?\d+)\s*,\s*(-?\d+\.?\d+)\s*$/);
  if (pair) {
    const hit = tryPair(pair[1], pair[2]);
    if (hit) return hit;
  }

  return null;
}
