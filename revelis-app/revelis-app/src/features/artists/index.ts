// Public artist directory feature: fetches the global artist list (featured /
// active first) for the home rail, and a single artist (by id or slug) for the
// detail screen. Mirrors the organizers feature.

import { useQuery } from '@tanstack/react-query';
import { artistService } from '@/services';
import type { Artist, Event } from '@/types';

/** Real artists for the home "Artists" rail. */
export async function getArtists(limit = 20): Promise<Artist[]> {
  try {
    return await artistService.listArtists(limit);
  } catch {
    // An empty rail is correct here: the admin dashboard's artist directory is
    // the only source of artists, so a fetch failure must show nothing rather
    // than substitute names that aren't in it.
    return [];
  }
}

export function useArtists(limit = 20) {
  return useQuery({
    queryKey: ['artists', 'list', limit],
    queryFn: () => getArtists(limit),
    staleTime: 5 * 60 * 1000,
  });
}

export function useArtist(idOrSlug: string | undefined) {
  return useQuery({
    queryKey: ['artist', idOrSlug],
    queryFn: () => artistService.getArtist(idOrSlug!),
    enabled: !!idOrSlug,
    staleTime: 5 * 60 * 1000,
  });
}

/**
 * The events this artist performs at (the ONLY source for the artist page's
 * Upcoming/Past tabs), via the backend event_artists link. Refetched on every
 * visit so a freshly-linked event — or one that just crossed into "past" — is
 * reflected immediately, not served from a stale cache.
 */
export function useArtistEvents(idOrSlug: string | undefined) {
  return useQuery<Event[]>({
    queryKey: ['artist', idOrSlug, 'events'],
    queryFn: () => artistService.getArtistEvents(idOrSlug!),
    enabled: !!idOrSlug,
    staleTime: 30 * 1000,
    refetchOnMount: 'always',
  });
}
