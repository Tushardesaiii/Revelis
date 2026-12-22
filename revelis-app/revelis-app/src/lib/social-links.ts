// Opening an artist's / organizer's social links.
//
// Two problems this solves:
//
// 1. The backend stores these as bare, scheme-less strings — "instagram.com/foo",
//    "open.spotify.com/artist/123", "kirtidan.com". `Linking.openURL` cannot
//    resolve a handler without a scheme, so passing them straight through does
//    nothing at all. Everything is normalised to https:// first.
//
// 2. A web URL opens the browser when the user has the actual app installed.
//    Where a network has a documented custom scheme we try that first, so the
//    tap lands in the Instagram / Spotify app itself.
//
// We deliberately do NOT use `canOpenURL` to test the custom schemes. On Android
// 11+ it returns false for any scheme not declared in the manifest's <queries>,
// which would silently disable app deep-linking for anyone who hasn't listed
// every network. Attempting the open and catching the rejection is both more
// accurate and free of manifest upkeep — an unhandled scheme rejects, and we
// simply fall through to the next candidate.

import { Linking } from 'react-native';

export type SocialNetwork = 'instagram' | 'youtube' | 'spotify' | 'website';

/** Promote a stored value to a fully-qualified https URL. */
export function toWebUrl(raw: string | undefined | null): string | null {
  const value = raw?.trim();
  if (!value) return null;
  if (/^https?:\/\//i.test(value)) return value;
  // Protocol-relative ("//instagram.com/x") and bare ("instagram.com/x") both
  // just need a scheme; strip any leading slashes so we don't emit https:///.
  return `https://${value.replace(/^\/+/, '')}`;
}

/** "instagram.com/foo", "@foo" and "foo" all resolve to the handle "foo". */
function instagramHandle(raw: string): string | null {
  const fromUrl = raw.match(/instagram\.com\/([A-Za-z0-9._]+)/i);
  if (fromUrl) return fromUrl[1];
  // A bare handle has no dots or slashes to look like a domain or path.
  const bare = raw.trim().replace(/^@/, '');
  return bare && !/[./]/.test(bare) ? bare : null;
}

/** open.spotify.com/artist/<id> → spotify:artist:<id> (also album/track/playlist). */
function spotifyUri(raw: string): string | null {
  const m = raw.match(
    /open\.spotify\.com\/(?:intl-[a-z]+\/)?(artist|album|track|playlist)\/([A-Za-z0-9]+)/i,
  );
  return m ? `spotify:${m[1].toLowerCase()}:${m[2]}` : null;
}

/**
 * Ordered list of URIs to attempt: native app scheme first (when we can build
 * one), https last. YouTube and plain websites get https only — the YouTube app
 * already claims its own https links via App/Universal Links on both platforms,
 * and its custom schemes are unreliable for channel URLs.
 */
export function socialLinkCandidates(network: SocialNetwork, raw: string): string[] {
  const candidates: string[] = [];

  if (network === 'instagram') {
    const handle = instagramHandle(raw);
    if (handle) candidates.push(`instagram://user?username=${handle}`);
  } else if (network === 'spotify') {
    const uri = spotifyUri(raw);
    if (uri) candidates.push(uri);
  }

  const web = toWebUrl(raw);
  if (web) candidates.push(web);

  return candidates;
}

/**
 * Opens the link in the native app when installed, otherwise the browser.
 * Resolves false only if every candidate failed, so callers can surface it.
 */
export async function openSocialLink(network: SocialNetwork, raw: string): Promise<boolean> {
  for (const uri of socialLinkCandidates(network, raw)) {
    try {
      await Linking.openURL(uri);
      return true;
    } catch {
      // Scheme has no handler (app not installed) — try the next candidate.
    }
  }
  return false;
}
