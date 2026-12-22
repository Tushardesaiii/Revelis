// Public organizer profile feature: fetches an organizer (by id or slug) plus
// their published events from the consumer discovery surface.

import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '@/lib/http/client';
import { mapOrganizer, mapPublicEvent } from '@/services/api/mappers';
import { resolveMediaUrl } from '@/lib/media-url';
import type { Event, Organizer } from '@/types';
import { ENDPOINTS } from '@/lib/http/endpoints';

export interface OrganizerProfile extends Organizer {
  events: Event[];
}

export async function getPublicOrganizer(idOrSlug: string): Promise<OrganizerProfile> {
  const data = await apiRequest<any>(ENDPOINTS.organizers.detail(idOrSlug), {
    method: 'GET',
    auth: false,
  });
  const organizer = mapOrganizer(data) ?? { id: idOrSlug, name: 'Organizer' };
  const events = Array.isArray(data?.events) ? data.events.map(mapPublicEvent) : [];
  return { ...organizer, events };
}

export function useOrganizer(idOrSlug: string | undefined) {
  return useQuery({
    queryKey: ['organizer', idOrSlug],
    queryFn: () => getPublicOrganizer(idOrSlug!),
    enabled: !!idOrSlug,
    staleTime: 5 * 60 * 1000,
  });
}

// --- Organizers discovery rail --------------------------------------------

export interface OrganizerListItem {
  id: string;
  name: string;
  slug: string | null;
  logoUrl: string | null;
  city: string | null;
  verified: boolean;
  eventCount: number;
}

/** Real organizers (each with a published public event) for the home rail. */
export async function getPublicOrganizers(): Promise<OrganizerListItem[]> {
  const data = await apiRequest<any>(ENDPOINTS.organizers.list, { method: 'GET', auth: false });
  // Re-host each logo on the reliable proxy origin (raw Railway CDN links fail to
  // load on cellular and render black). See lib/media-url.
  return Array.isArray(data)
    ? data.map((o: any) => ({ ...o, logoUrl: resolveMediaUrl(o?.logoUrl) }))
    : [];
}

export function useOrganizers() {
  return useQuery({
    queryKey: ['organizers', 'list'],
    queryFn: getPublicOrganizers,
    staleTime: 5 * 60 * 1000,
  });
}
