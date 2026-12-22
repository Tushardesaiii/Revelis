import type { Event, SearchFilters } from '@/types';
import type { ISearchService } from '../types';
import { mockEvents } from './data';

const delay = (ms = 150) => new Promise((r) => setTimeout(r, ms));

const TRENDING: Record<string, string[]> = {
  ahmedabad: ['Neon Garba', 'Arijit Singh', 'Navratri 2025', 'EDM Night', 'Zakir Khan'],
  surat: ['Garba Fest', 'Comedy Night', 'IPL Screening'],
  vadodara: ['Garba Mahotsav', 'Live Concert'],
};

export class MockSearchService implements ISearchService {
  async search(
    filters: SearchFilters,
  ): Promise<{ events: Event[]; total: number }> {
    await delay(200);
    let results = [...mockEvents];

    if (filters.query) {
      const q = filters.query.toLowerCase();
      results = results.filter(
        (e) =>
          e.title.toLowerCase().includes(q) ||
          e.tags.some((t) => t.includes(q)) ||
          e.artistLineup.some((a) => a.toLowerCase().includes(q)) ||
          e.category.includes(q),
      );
    }
    if (filters.city) {
      results = results.filter(
        (e) => e.city.toLowerCase() === filters.city.toLowerCase(),
      );
    }
    if (filters.category) {
      results = results.filter((e) => e.category === filters.category);
    }
    if (filters.priceRange) {
      results = results.filter(
        (e) =>
          e.priceFrom >= filters.priceRange.min &&
          e.priceFrom <= filters.priceRange.max,
      );
    }

    return { events: results, total: results.length };
  }

  async getSuggestions(query: string): Promise<string[]> {
    await delay(100);
    if (!query) return [];
    const q = query.toLowerCase();
    const titles = mockEvents
      .filter((e) => e.title.toLowerCase().includes(q))
      .map((e) => e.title);
    const artists = mockEvents
      .flatMap((e) => e.artistLineup)
      .filter((a) => a.toLowerCase().includes(q));
    return [...new Set([...titles, ...artists])].slice(0, 8);
  }

  async getTrendingSearches(city: string): Promise<string[]> {
    await delay();
    return TRENDING[city.toLowerCase()] ?? TRENDING.ahmedabad;
  }
}
