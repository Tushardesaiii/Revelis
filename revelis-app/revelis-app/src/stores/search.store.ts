import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Event, SearchFilters } from '@/types';
import { searchService } from '@/services';
import { asyncJSONStorage } from '@/lib/storage/persistStorage';

const defaultFilters: SearchFilters = {
  query: '',
  city: 'Ahmedabad',
  category: '',
  dateRange: { start: '', end: '' },
  priceRange: { min: 0, max: 50000 },
  matchScoreMin: 0,
  friendsGoing: false,
  sortBy: 'relevance',
};

interface SearchState {
  query: string;
  filters: SearchFilters;
  results: Event[];
  suggestions: string[];
  trending: string[];
  isSearching: boolean;
  error: string | null;
}

interface SearchActions {
  setQuery: (query: string) => void;
  updateFilters: (partial: Partial<SearchFilters>) => void;
  search: () => Promise<void>;
  loadSuggestions: (query: string) => Promise<void>;
  loadTrending: (city: string) => Promise<void>;
  clearSearch: () => void;
  clearError: () => void;
  /** Wipe the previous account's search results/suggestions on logout.
   *  Deliberately KEEPS `filters` — city is a persisted device preference and
   *  `auth.logout()` preserves it for the same reason. */
  reset: () => void;
}

export const useSearchStore = create<SearchState & SearchActions>()(
  persist(
  (set, get) => ({
    query: '',
    filters: defaultFilters,
    results: [],
    suggestions: [],
    trending: [],
    isSearching: false,
    error: null,

    clearError: () => set({ error: null }),

    setQuery: (query) => {
      set({ query, filters: { ...get().filters, query } });
    },

    updateFilters: (partial) => {
      set({ filters: { ...get().filters, ...partial } });
    },

    search: async () => {
      set({ isSearching: true, error: null });
      try {
        const { events } = await searchService.search(get().filters);
        set({ results: events });
      } catch (e: any) {
        set({ error: e?.message || 'Search failed' });
      } finally {
        set({ isSearching: false });
      }
    },

    loadSuggestions: async (query) => {
      try {
        const suggestions = await searchService.getSuggestions(query);
        set({ suggestions });
      } catch (e: any) {
        set({ error: e?.message || 'Failed to load suggestions' });
      }
    },

    loadTrending: async (city) => {
      try {
        const trending = await searchService.getTrendingSearches(city);
        set({ trending });
      } catch (e: any) {
        set({ error: e?.message || 'Failed to load trending searches' });
      }
    },

    clearSearch: () => {
      set({
        query: '',
        filters: defaultFilters,
        results: [],
        suggestions: [],
      });
    },

    reset: () => {
      set({
        query: '',
        results: [],
        suggestions: [],
        isSearching: false,
        error: null,
      });
    },
  }),
  {
    name: 'revelis:search',
    storage: asyncJSONStorage(),
    // Persist only client state — server results/suggestions live transiently
    // (and belong in TanStack Query once search is migrated).
    partialize: (state) => ({ filters: state.filters }),
  },
  ),
);
