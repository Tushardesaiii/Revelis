"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { reconciliationService, type ReconciliationRunResult } from "@/lib/api/reconciliation.service";

const KEY = ["reconciliation-reports"] as const;

export function useReconciliationReports() {
  return useQuery({ queryKey: KEY, queryFn: () => reconciliationService.reports({ limit: 100 }) });
}

export function useRunReconciliation() {
  const qc = useQueryClient();
  return useMutation<ReconciliationRunResult, Error, void>({
    mutationFn: () => reconciliationService.run(),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}
