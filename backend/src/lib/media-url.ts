import { cloudflareCdnService } from '../modules/media/cloudflare-cdn.service.js';

// Legacy rows across the app may carry an image field as an absolute URL baked
// from whatever CDN_BASE_URL (or a presigned/private URL) was active at upload
// time — extracting just the storage key lets it be re-resolved against the
// CURRENT host on every read instead of staying frozen (or expiring) forever.
export function extractCdnStorageKey(url: string | null | undefined): string | null {
  if (!url) return null;
  const idx = url.indexOf('/cdn/');
  if (idx === -1) return null;
  return url.slice(idx + '/cdn/'.length);
}

/**
 * Prefer a fresh URL built from a known storage key (e.g. an asset-table join);
 * fall back to extracting a key out of a legacy baked/expiring URL so old data
 * self-heals with no backfill migration — every read re-resolves against
 * today's CDN_BASE_URL. Values that aren't CDN paths at all (presets, external
 * URLs, dev data-URIs) pass through unchanged.
 */
export function resolveCdnUrl(key: string | null | undefined, legacyValue: string | null | undefined): string | null {
  if (key) return cloudflareCdnService.buildPublicUrl(key);
  const legacyKey = extractCdnStorageKey(legacyValue);
  return legacyKey ? cloudflareCdnService.buildPublicUrl(legacyKey) : (legacyValue ?? null);
}
