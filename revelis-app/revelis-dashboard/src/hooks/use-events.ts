"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { eventsService, type BackendEvent, type CreateEventInput, type UpdateEventInput } from "@/lib/api";
import { qk } from "@/lib/query/keys";

export function useEvents(params?: { status?: string; search?: string }, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: qk.events.list(params),
    queryFn: () => eventsService.list(params).then((r) => r.items),
    enabled: options?.enabled ?? true,
  });
}

export function useEvent(slug: string | undefined) {
  return useQuery({
    queryKey: qk.events.detail(slug ?? ""),
    queryFn: () => eventsService.get(slug!),
    enabled: !!slug,
  });
}

export function useEventTickets(eventId: string | undefined) {
  return useQuery({
    queryKey: qk.events.tickets(eventId ?? ""),
    queryFn: () => eventsService.listTicketTypes(eventId!),
    enabled: !!eventId,
  });
}

export function useCreateEvent() {
  const qc = useQueryClient();
  return useMutation<BackendEvent, Error, CreateEventInput>({
    mutationFn: (input) => eventsService.createFull(input),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.events.all }),
  });
}

/** Full edit of an existing event (works for drafts AND published events). */
export function useUpdateEvent() {
  const qc = useQueryClient();
  return useMutation<BackendEvent, Error, UpdateEventInput>({
    mutationFn: (input) => eventsService.updateFull(input),
    onSuccess: (event) => {
      qc.invalidateQueries({ queryKey: qk.events.all });
      qc.invalidateQueries({ queryKey: qk.events.detail(event.slug) });
      qc.invalidateQueries({ queryKey: qk.events.tickets(event.id) });
    },
  });
}

/** Superadmin "approve & take live" → publish the event. */
export function usePublishEvent() {
  const qc = useQueryClient();
  return useMutation<BackendEvent, Error, { slug: string; lastKnownUpdatedAt: string }>({
    mutationFn: ({ slug, lastKnownUpdatedAt }) => eventsService.publish(slug, lastKnownUpdatedAt),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.events.all }),
  });
}
