// Resolve a pasted Google Maps link into coordinates.
//
// The dashboard can already parse coordinates out of a full Maps URL client-side
// (see revelis-dashboard/src/lib/maps.ts). What it CAN'T do from the browser is
// expand a share/short link (maps.app.goo.gl, goo.gl/maps) or a /place/ URL that
// has no coordinates in its text — that needs following redirects server-side.
//
// SSRF-safe: we only ever fetch known Google Maps hosts, never arbitrary URLs.

export interface ResolvedMaps {
  latitude: number;
  longitude: number;
  /** The final (expanded) URL we resolved coordinates from. */
  resolvedUrl: string;
}

const ALLOWED_HOSTS = new Set([
  'google.com',
  'www.google.com',
  'maps.google.com',
  'maps.app.goo.gl',
  'goo.gl',
  'g.co',
  'maps.google.co.in',
  'google.co.in',
]);

function inRange(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) && Number.isFinite(lng) &&
    lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180 &&
    !(lat === 0 && lng === 0)
  );
}

/** Extract a lat/lng from any string that contains a Maps-style coordinate. */
export function parseLatLng(input: string): { latitude: number; longitude: number } | null {
  const s = input.trim();
  if (!s) return null;
  const pair = (a: string, b: string) => {
    const lat = Number(a);
    const lng = Number(b);
    return inRange(lat, lng) ? { latitude: lat, longitude: lng } : null;
  };

  // !3d<lat>!4d<lng> — precise place marker.
  const marker = s.match(/!3d(-?\d+\.?\d*)!4d(-?\d+\.?\d*)/);
  if (marker) { const hit = pair(marker[1], marker[2]); if (hit) return hit; }
  // @<lat>,<lng> — map centre.
  const at = s.match(/@(-?\d+\.?\d*),(-?\d+\.?\d*)/);
  if (at) { const hit = pair(at[1], at[2]); if (hit) return hit; }
  // q= / query= / ll= / destination= / center= parameters.
  const param = s.match(/[?&](?:q|query|ll|destination|center|daddr)=(-?\d+\.?\d*),(-?\d+\.?\d*)/);
  if (param) { const hit = pair(param[1], param[2]); if (hit) return hit; }
  // Bare "lat, lng".
  const bare = s.match(/^\s*(-?\d+\.?\d+)\s*,\s*(-?\d+\.?\d+)\s*$/);
  if (bare) { const hit = pair(bare[1], bare[2]); if (hit) return hit; }
  return null;
}

function isAllowedMapsUrl(raw: string): URL | null {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  return ALLOWED_HOSTS.has(url.hostname.toLowerCase()) ? url : null;
}

/**
 * Resolve a pasted value to coordinates. Handles a bare "lat,lng", a full Maps
 * URL with inline coordinates, and — by following redirects — Google Maps short
 * links / place URLs. Returns null if nothing usable is found.
 */
export async function resolveMapsLink(input: string): Promise<ResolvedMaps | null> {
  const value = input.trim();
  if (!value) return null;

  // A bare "lat,lng" (not a URL) is accepted directly.
  const looksLikeUrl = /^https?:\/\//i.test(value);
  if (!looksLikeUrl) {
    const bare = parseLatLng(value);
    return bare ? { ...bare, resolvedUrl: value } : null;
  }

  // Any URL must be a Google Maps host — this guards BOTH the inline-coordinate
  // parse and the fetch below (so a hostile URL can never be fetched or trusted).
  const url = isAllowedMapsUrl(value);
  if (!url) return null;

  // Coordinates already present in the (Google) URL text — no fetch needed.
  const direct = parseLatLng(value);
  if (direct) return { ...direct, resolvedUrl: value };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(url.toString(), {
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        // A desktop UA gets the coordinate-bearing Maps page rather than a
        // consent/app-interstitial variant.
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0 Safari/537.36',
      },
    });

    // The expanded URL usually carries @lat,lng or !3d!4d.
    const fromFinalUrl = parseLatLng(res.url);
    if (fromFinalUrl) return { ...fromFinalUrl, resolvedUrl: res.url };

    // Fall back to scanning the page body (place pages embed !3d!4d / @lat,lng).
    const body = await res.text();
    const fromBody = parseLatLng(body);
    if (fromBody) return { ...fromBody, resolvedUrl: res.url };

    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}
