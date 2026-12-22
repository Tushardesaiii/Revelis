// Mock implementation of IArtistService. Builds a stable artist directory from
// the bundled artist photos so the home rail / detail screen render real-looking
// data offline or before any artists exist in the backend.

import type { Artist, Event } from '@/types';
import type { IArtistService } from '../types';
import { ARTIST_PHOTOS, artistImage } from './images';

const delay = (ms = 200) => new Promise((r) => setTimeout(r, ms));

function slugify(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// Stable pseudo follower count derived from the name so each artist looks distinct.
function followersFrom(name: string): number {
  const seed = name.split('').reduce((a, c) => a + c.charCodeAt(0), 0);
  return (seed % 90 + 12) * 1000;
}

const MOCK_ARTISTS: Artist[] = Object.keys(ARTIST_PHOTOS).map((name) => {
  const slug = slugify(name);
  return {
    id: slug,
    slug,
    name,
    photoUrl: artistImage(name),
    genres: ['live'],
    verified: true,
    followerCount: followersFrom(name),
    eventCount: 0,
  };
});

export class MockArtistService implements IArtistService {
  async listArtists(limit?: number): Promise<Artist[]> {
    await delay();
    return typeof limit === 'number' ? MOCK_ARTISTS.slice(0, limit) : MOCK_ARTISTS;
  }

  async getArtist(idOrSlug: string): Promise<Artist | null> {
    await delay();
    const key = idOrSlug.toLowerCase();
    return (
      MOCK_ARTISTS.find(
        (a) =>
          a.slug.toLowerCase() === key ||
          a.id.toLowerCase() === key ||
          a.name.toLowerCase() === key,
      ) ?? null
    );
  }

  async getArtistEvents(_idOrSlug: string): Promise<Event[]> {
    await delay();
    // The mock directory has no event linkage — the real API provides this.
    return [];
  }
}
