"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { accessibilityService, type AccessZone, type AccessRequest } from "@/lib/api/accessibility.service";

const zonesKey = (eventId: string) => ["access", "zones", eventId] as const;
const requestsKey = (eventId: string) => ["access", "requests", eventId] as const;

export function useAccessZones(eventId: string | undefined) {
  return useQuery({
    queryKey: zonesKey(eventId ?? ""),
    queryFn: () => accessibilityService.listZones(eventId!),
    enabled: !!eventId,
  });
}

export function useAccessRequests(eventId: string | undefined) {
  return useQuery({
    queryKey: requestsKey(eventId ?? ""),
    queryFn: () => accessibilityService.listRequests(eventId!),
    enabled: !!eventId,
  });
}

export function useZoneMutations(eventId: string) {
  const qc = useQueryClient();
  const invalidate = () => qc.invalidateQueries({ queryKey: zonesKey(eventId) });
  return {
    create: useMutation<AccessZone, Error, { name: string; gate?: string | null; total: number; used?: number }>({
      mutationFn: (b) => accessibilityService.createZone({ eventId, ...b }),
      onSuccess: invalidate,
    }),
    update: useMutation<AccessZone, Error, { id: string; body: Partial<{ name: string; gate: string | null; total: number; used: number }> }>({
      mutationFn: ({ id, body }) => accessibilityService.updateZone(id, body),
      onSuccess: invalidate,
    }),
    remove: useMutation<AccessZone, Error, string>({
      mutationFn: (id) => accessibilityService.removeZone(id),
      onSuccess: invalidate,
    }),
  };
}

export function useRequestMutations(eventId: string) {
  const qc = useQueryClient();
  const invalidate = () => qc.invalidateQueries({ queryKey: requestsKey(eventId) });
  return {
    create: useMutation<AccessRequest, Error, { attendeeName: string; need: string; gate?: string | null; contact?: string | null }>({
      mutationFn: (b) => accessibilityService.createRequest({ eventId, ...b }),
      onSuccess: invalidate,
    }),
    update: useMutation<AccessRequest, Error, { id: string; body: Parameters<typeof accessibilityService.updateRequest>[1] }>({
      mutationFn: ({ id, body }) => accessibilityService.updateRequest(id, body),
      onSuccess: invalidate,
    }),
    remove: useMutation<AccessRequest, Error, string>({
      mutationFn: (id) => accessibilityService.removeRequest(id),
      onSuccess: invalidate,
    }),
  };
}
