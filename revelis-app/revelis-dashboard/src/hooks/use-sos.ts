"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { sosService, type BackendSosAlert } from "@/lib/api/sos.service";
import type { SOSStatus } from "@/lib/types";

export function useSosAlerts(eventId?: string) {
  return useQuery({
    queryKey: ["sos", eventId ?? "all"] as const,
    queryFn: () => sosService.list(eventId ? { eventId } : undefined),
    // On-ground safety — keep the console fresh.
    refetchInterval: 20_000,
  });
}

export function useUpdateSosStatus() {
  const qc = useQueryClient();
  return useMutation<BackendSosAlert, Error, { id: string; status: SOSStatus }>({
    mutationFn: ({ id, status }) => sosService.updateStatus(id, status),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["sos"] }),
  });
}
