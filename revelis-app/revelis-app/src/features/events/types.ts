// The events feature's public type surface. Re-exported from the shared domain
// types today; if event shapes ever diverge per-feature, narrow them here without
// touching consumers.

export type { Event, PassType, SearchFilters } from '@/types';
export type { EventsPage } from './api';
