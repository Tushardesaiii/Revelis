"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { refundsService, type BackendRefund } from "@/lib/api/refunds.service";

const KEY = ["refunds"] as const;

export function useRefunds() {
  return useQuery({ queryKey: KEY, queryFn: () => refundsService.list({ limit: 100 }) });
}

export function useApproveRefund() {
  const qc = useQueryClient();
  return useMutation<BackendRefund, Error, string>({
    mutationFn: (id) => refundsService.approve(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}

export function useRejectRefund() {
  const qc = useQueryClient();
  return useMutation<BackendRefund, Error, { id: string; rejectionReason?: string }>({
    mutationFn: ({ id, rejectionReason }) => refundsService.reject(id, rejectionReason),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}
