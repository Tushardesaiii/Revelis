import ENV from '@/config/env';

// Backend image URLs are baked as absolute links against CDN_BASE_URL, which
// points at the raw Railway origin (…up.railway.app/cdn/<key>). Phones on
// cellular can't complete a reliable TLS handshake to Railway's raw edge — the
// same reason API traffic goes through the Cloudflare Worker proxy (see
// config/env). An <Image> pointed straight at Railway therefore just fails to
// load and renders as a black/empty box.
//
// The proxy is a transparent pass-through for every path, so re-hosting the
// image on the app's API origin (…workers.dev/cdn/<key>) makes it load over the
// same reliable link the rest of the app uses. We key off the `/cdn/` path
// segment (not a hard-coded host) so it self-heals if CDN_BASE_URL ever changes.

const CDN_MARKER = '/cdn/';

/**
 * Re-host a backend CDN image URL on the app's API origin (the reliable proxy).
 * Data URIs, bundled/local files, presets and unrelated external URLs pass
 * through untouched.
 */
export function resolveMediaUrl(url?: string | null): string | null {
  if (!url) return url ?? null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  // Non-network sources: dev data-URIs, bundled assets, local files.
  if (/^(data:|file:|asset:|blob:)/i.test(trimmed)) return trimmed;

  const idx = trimmed.indexOf(CDN_MARKER);
  if (idx === -1) return trimmed; // preset / external / already on our origin

  const base = ENV.API_URL.replace(/\/+$/, '');
  // Keep everything from '/cdn/…' onward; swap only the origin.
  return base + trimmed.slice(idx);
}
