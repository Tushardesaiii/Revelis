// Real backend implementation of IArtistService against the public artist
// directory (/public/artists). These endpoints are unauthenticated and span
// all tenants, returning featured/active artists first for the home rail.

import type { Artist, Event } from '@/types';
import type { IArtistService } from '../types';
import { apiRequest } from '@/lib/http/client';
import { ApiError } from '@/lib/http/errors';
import { mapArtist, mapPublicEvent } from './mappers';
import { ENDPOINTS } from '@/lib/http/endpoints';

const PUBLIC = { auth: false as const };

export class ApiArtistService implements IArtistService {
  async listArtists(limit?: number): Promise<Artist[]> {
    const data = await apiRequest<any[]>(ENDPOINTS.artists.list, {
      method: 'GET',
      query: limit ? { limit } : undefined,
      ...PUBLIC,
    });
    return (Array.isArray(data) ? data : []).map(mapArtist);
  }

  async getArtist(idOrSlug: string): Promise<Artist | null> {
    try {
      const dto = await apiRequest<any>(ENDPOINTS.artists.detail(idOrSlug), {
        method: 'GET',
        ...PUBLIC,
      });
      return dto ? mapArtist(dto) : null;
    } catch (err) {
      // A missing artist (legacy mock name, unknown slug) is not an error here —
      // the caller falls back to a name-derived placeholder.
      if (err instanceof ApiError && (err.status === 404 || err.code === 'NOT_FOUND')) {
        return null;
      }
      throw err;
    }
  }

  async getArtistEvents(idOrSlug: string): Promise<Event[]> {
    try {
      const data = await apiRequest<any[]>(
        ENDPOINTS.artists.events(idOrSlug),
        { method: 'GET', ...PUBLIC },
      );
      return (Array.isArray(data) ? data : []).map(mapPublicEvent);
    } catch (err) {
      // A missing artist just means no linked events — never surface an error to
      // the artist screen, which simply shows empty Upcoming/Past tabs.
      if (err instanceof ApiError && (err.status === 404 || err.code === 'NOT_FOUND')) {
        return [];
      }
      throw err;
    }
  }
}
