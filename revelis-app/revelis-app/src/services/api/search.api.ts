// Real backend implementation of ISearchService over the public discovery
// surface (/public/events). Suggestions reuse the same search endpoint (event
// titles). Trending searches have no backend yet (Pending P8) → empty list.

import type { Event, SearchFilters } from '@/types';
import type { ISearchService } from '../types';
import { apiRequest, apiRequestWithMeta } from '@/lib/http/client';
import { mapPublicEvent } from './mappers';

// Read the signed-in user from the dependency-free token/session store rather
// than from `auth.store`. Importing the store here closed a cycle
// (auth.store -> @/services -> search.api -> auth.store) that only survived
// because this reference was lazy; any reorder of the module graph would have
// left `useAuthStore` undefined at module-eval and crashed on boot.
// `auth.store` keeps this persisted copy in sync on login/restore/logout.
import { getStoredUser } from '@/lib/http/tokens';
import { ENDPOINTS } from '@/lib/http/endpoints';

const PUBLIC = { auth: false as const };

export class ApiSearchService implements ISearchService {
  async search(filters: SearchFilters): Promise<{ events: Event[]; total: number }> {
    const user = await getStoredUser();
    const { data, meta } = await apiRequestWithMeta<any[]>(ENDPOINTS.events.list, {
      method: 'GET',
      ...PUBLIC,
      query: {
        search: filters.query || undefined,
        city: filters.city && filters.city !== 'all' ? filters.city : undefined,
        category:
          filters.category && filters.category !== 'all' ? filters.category : undefined,
        sortBy: filters.sortBy || undefined,
        userId: user?.id || undefined,
        limit: 30,
      },
    });
    const events = (Array.isArray(data) ? data : []).map(mapPublicEvent);
    return { events, total: typeof meta?.total === 'number' ? meta.total : events.length };
  }

  async getSuggestions(query: string): Promise<string[]> {
    if (!query.trim()) return [];
    const data = await apiRequest<any[]>(ENDPOINTS.events.list, {
      method: 'GET',
      ...PUBLIC,
      query: { search: query, limit: 8 },
    });
    const titles = (Array.isArray(data) ? data : [])
      .map((e: any) => e?.title)
      .filter((t: unknown): t is string => typeof t === 'string');
    return [...new Set(titles)].slice(0, 8);
  }

  async getTrendingSearches(_city: string): Promise<string[]> {
    // No trending-search backend yet (Pending P8).
    return [];
  }
}
