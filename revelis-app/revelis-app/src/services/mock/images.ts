import { Asset } from 'expo-asset';
import { resolveMediaUrl } from '@/lib/media-url';

/**
 * Local mock media (real, free-to-use photos bundled under `assets/mock/`).
 *
 * The whole app loads images with `source={{ uri }}`, so we resolve each
 * `require()`d bundled asset to a URI string here. That keeps every existing
 * consumer working untouched — no component has to special-case local sources.
 *
 * Artists: real photos from Wikimedia Commons. Event posters: real portrait
 * (3:4) event-poster artwork sourced from District (district.in). These are
 * commercial promotional posters used here for the demo only — replace with
 * licensed artwork before production. See assets/mock/CREDITS.md.
 */
const uri = (mod: number): string => Asset.fromModule(mod).uri;

// ---------------------------------------------------------------------------
// Artist photos — keyed by the exact name used in `event.artistLineup`
// and the home "Artists" rail. Names without a real photo fall back to a
// stable generated face via `artistImage()`.
// ---------------------------------------------------------------------------

export const ARTIST_PHOTOS: Record<string, string> = {
  'Kirtidan Gadhvi': uri(require('../../../assets/mock/artists/kirtidan-gadhvi.jpg')),
  'Aditya Gadhvi': uri(require('../../../assets/mock/artists/aditya-gadhvi.jpg')),
  'Geeta Rabari': uri(require('../../../assets/mock/artists/geeta-rabari.jpg')),
  'Falguni Pathak': uri(require('../../../assets/mock/artists/falguni-pathak.jpg')),
  'Arijit Singh': uri(require('../../../assets/mock/artists/arijit-singh.jpg')),
  'Zakir Khan': uri(require('../../../assets/mock/artists/zakir-khan.jpg')),
  Ritviz: uri(require('../../../assets/mock/artists/ritviz.jpg')),
  'Aakash Gupta': uri(require('../../../assets/mock/artists/aakash-gupta.jpg')),
};

/** Real artist photo when we have one, otherwise a stable generated face. */
export const artistImage = (name: string): string =>
  ARTIST_PHOTOS[name] ??
  `https://i.pravatar.cc/400?u=${encodeURIComponent(name)}`;

// ---------------------------------------------------------------------------
// Event posters — real portrait (3:4) event artwork from District. See CREDITS.md.
// ---------------------------------------------------------------------------

export const POSTERS = {
  garba1: uri(require('../../../assets/mock/posters/garba-1.jpg')),
  garba2: uri(require('../../../assets/mock/posters/garba-2.jpg')),
  garba3: uri(require('../../../assets/mock/posters/garba-3.jpg')),
  garba4: uri(require('../../../assets/mock/posters/garba-4.jpg')),
  stadium: uri(require('../../../assets/mock/posters/stadium-view.jpg')),
  cricket: uri(require('../../../assets/mock/posters/cricket-stadium.jpg')),
  comedy1: uri(require('../../../assets/mock/posters/comedy-1.jpg')),
  comedy2: uri(require('../../../assets/mock/posters/comedy-2.jpg')),
  edm: uri(require('../../../assets/mock/posters/edm-1.jpg')),
  cinema: uri(require('../../../assets/mock/posters/cinema-1.jpg')),
};

// ---------------------------------------------------------------------------
// Default profile avatars — six bundled, distinct flat-colour placeholder
// images the user can pick from on the Edit Profile screen (or upload their
// own). Each is a solid (non-gradient) colour with a different event-vibe glyph
// so the set reads as clearly distinct. Bundled locally so they always render
// without a network round-trip. Swap the PNGs under assets/mock/avatars/ to
// rebrand them.
// ---------------------------------------------------------------------------

export const PRESET_AVATARS: string[] = [
  uri(require('../../../assets/mock/avatars/avatar-1.png')),
  uri(require('../../../assets/mock/avatars/avatar-2.png')),
  uri(require('../../../assets/mock/avatars/avatar-3.png')),
  uri(require('../../../assets/mock/avatars/avatar-4.png')),
  uri(require('../../../assets/mock/avatars/avatar-5.png')),
  uri(require('../../../assets/mock/avatars/avatar-6.png')),
];

// Stable per-user default so a user without a photo always gets the SAME preset
// (not a random one each render). Hashes the seed (user id / phone / name).
function hashSeed(seed: string): number {
  let h = 0;
  for (let i = 0; i < seed.length; i++) {
    h = (h * 31 + seed.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

/** Deterministic default preset for a user that hasn't set a photo. */
export const defaultAvatarFor = (seed?: string): string =>
  PRESET_AVATARS[hashSeed(seed && seed.length ? seed : 'guest') % PRESET_AVATARS.length];

/**
 * The avatar to render for a user. Returns their custom/preset photo when set,
 * otherwise a stable default preset — so an empty avatar never shows as a blank
 * black circle. `seed` keeps the default consistent for the same user.
 *
 * A backend-hosted photo arrives as a `/cdn/<key>` URL on the raw origin, which
 * is unloadable on cellular — resolveMediaUrl re-hosts it on the proxy. Doing it
 * here means every caller that renders a user photo is covered by construction,
 * rather than each one having to remember (bundled presets, data URIs and
 * external URLs pass through untouched).
 */
export const resolveAvatarUri = (avatar?: string | null, seed?: string): string => {
  const a = (resolveMediaUrl(avatar) ?? '').trim();
  return a.length ? a : defaultAvatarFor(seed);
};
