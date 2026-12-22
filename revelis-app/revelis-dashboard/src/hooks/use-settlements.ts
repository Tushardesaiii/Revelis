"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { settlementsService, type BackendSettlement } from "@/lib/api/settlements.service";
import type { SettlementStatus } from "@/lib/types";

const KEY = ["settlements"] as const;

export function useSettlements(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: KEY,
    queryFn: () => settlementsService.list(),
    enabled: options?.enabled ?? true,
  });
}

export function useGenerateSettlements() {
  const qc = useQueryClient();
  return useMutation<BackendSettlement[], Error, string>({
    mutationFn: (eventId) => settlementsService.generate(eventId),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}

export function useUpdateSettlementStatus() {
  const qc = useQueryClient();
  return useMutation<BackendSettlement, Error, { id: string; status: SettlementStatus; chequeNo?: string | null }>({
    mutationFn: ({ id, status, chequeNo }) => settlementsService.updateStatus(id, status, chequeNo),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}

export function useDeleteSettlement() {
  const qc = useQueryClient();
  return useMutation<BackendSettlement, Error, string>({
    mutationFn: (id) => settlementsService.remove(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}
