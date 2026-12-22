// Client-side filtering for the home feed grid. Kept pure + presentation-free so
// it can be unit-tested and reused. Operates on already-loaded events.

import type { Event } from '@/types';

export type PriceBucket = 'any' | 'free' | 'under500' | '500to1500' | 'above1500';
export type DateBucket = 'any' | 'today' | 'weekend' | 'week' | 'month';
export type FeedSort = 'relevance' | 'date' | 'price-low' | 'price-high';

export interface FeedFilters {
  price: PriceBucket;
  date: DateBucket;
  sort: FeedSort;
  featuredOnly: boolean;
}

export const DEFAULT_FEED_FILTERS: FeedFilters = {
  price: 'any',
  date: 'any',
  sort: 'relevance',
  featuredOnly: false,
};

// Labels for the filter chips (order = display order).
export const PRICE_OPTIONS: { value: PriceBucket; label: string }[] = [
  { value: 'any', label: 'Any price' },
  { value: 'free', label: 'Free' },
  { value: 'under500', label: 'Under ₹500' },
  { value: '500to1500', label: '₹500–₹1,500' },
  { value: 'above1500', label: 'Over ₹1,500' },
];

export const DATE_OPTIONS: { value: DateBucket; label: string }[] = [
  { value: 'any', label: 'Any date' },
  { value: 'today', label: 'Today' },
  { value: 'weekend', label: 'This weekend' },
  { value: 'week', label: 'This week' },
  { value: 'month', label: 'This month' },
];

export const SORT_OPTIONS: { value: FeedSort; label: string }[] = [
  { value: 'relevance', label: 'Relevance' },
  { value: 'date', label: 'Date' },
  { value: 'price-low', label: 'Price: Low to High' },
  { value: 'price-high', label: 'Price: High to Low' },
];

/** How many filters are set away from their default (drives the count badge). */
export function activeFilterCount(f: FeedFilters): number {
  let n = 0;
  if (f.price !== 'any') n += 1;
  if (f.date !== 'any') n += 1;
  if (f.sort !== 'relevance') n += 1;
  if (f.featuredOnly) n += 1;
  return n;
}

function priceMatches(bucket: PriceBucket, price: number): boolean {
  switch (bucket) {
    case 'free':
      return price <= 0;
    case 'under500':
      return price > 0 && price < 500;
    case '500to1500':
      return price >= 500 && price <= 1500;
    case 'above1500':
      return price > 1500;
    default:
      return true;
  }
}

const DAY_MS = 86_400_000;

function dateMatches(bucket: DateBucket, iso: string): boolean {
  if (bucket === 'any') return true;
  const d = new Date(iso).getTime();
  if (Number.isNaN(d)) return false;
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  switch (bucket) {
    case 'today':
      return d >= startOfToday && d < startOfToday + DAY_MS;
    case 'weekend': {
      // The coming Saturday 00:00 → Monday 00:00 (this week's weekend).
      const daysUntilSat = (6 - now.getDay() + 7) % 7;
      const satStart = startOfToday + daysUntilSat * DAY_MS;
      return d >= satStart && d < satStart + 2 * DAY_MS;
    }
    case 'week':
      return d >= startOfToday && d < startOfToday + 7 * DAY_MS;
    case 'month':
      return d >= startOfToday && d < startOfToday + 30 * DAY_MS;
    default:
      return true;
  }
}

/** Filter + sort a list of events by the given feed filters. */
export function applyFeedFilters(events: Event[], f: FeedFilters): Event[] {
  const filtered = events.filter(
    (e) =>
      priceMatches(f.price, e.priceFrom) &&
      dateMatches(f.date, e.startDate) &&
      (!f.featuredOnly || e.isFeatured),
  );

  switch (f.sort) {
    case 'date':
      return [...filtered].sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime());
    case 'price-low':
      return [...filtered].sort((a, b) => a.priceFrom - b.priceFrom);
    case 'price-high':
      return [...filtered].sort((a, b) => b.priceFrom - a.priceFrom);
    default:
      return filtered; // relevance = keep incoming order
  }
}
