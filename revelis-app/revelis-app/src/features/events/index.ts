// Public barrel for the events feature. Screens import from '@/features/events'.

export { eventKeys } from './keys';
export { eventsApi, ALL_EVENTS_PAGE_SIZE } from './api';
export {
  useFeaturedEvents,
  useTrendingEvents,
  useRecommendedEvents,
  useAllEvents,
  useEventsByCategory,
  useSearchEvents,
  useEvent,
  useEventPasses,
} from './queries';
export { useHomeEvents } from './hooks';
export type { Event, PassType, SearchFilters, EventsPage } from './types';
