import { API_ENV } from "./api/env";

/**
 * Resolve an image URL so it loads reliably from the dashboard.
 *
 * Uploaded images are stored with the backend's public `CDN_BASE_URL`, which in
 * dev is the **ngrok** tunnel (…ngrok-free.dev/cdn/…). ngrok's free tier serves a
 * browser-warning interstitial unless the request carries the
 * `ngrok-skip-browser-warning` header — and an `<img>` tag can't send custom
 * headers, so the image comes back as the warning HTML and appears broken.
 *
 * The dashboard already talks to the backend at `API_ENV.API_URL` (localhost in
 * dev, the real API host in prod). So we rewrite any absolute `/cdn/<key>` URL to
 * that same origin, which is reachable directly with no interstitial. Data/blob
 * URIs (fresh local previews) and non-CDN URLs pass through untouched.
 */
export function resolveMediaUrl(url?: string | null): string | undefined {
  if (!url) return undefined;
  if (url.startsWith("data:") || url.startsWith("blob:")) return url;

  const cdnIdx = url.indexOf("/cdn/");
  if (cdnIdx !== -1) {
    return `${API_ENV.API_URL}${url.slice(cdnIdx)}`;
  }
  return url;
}
