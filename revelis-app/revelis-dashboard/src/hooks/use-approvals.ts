"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { approvalsService, type ReviewEvent } from "@/lib/api/approvals.service";

const KEY = ["approvals", "review"] as const;

export function useEventsForReview() {
  return useQuery({
    queryKey: KEY,
    queryFn: () => approvalsService.listForReview("draft"),
  });
}

export function useApproveEvent() {
  const qc = useQueryClient();
  return useMutation<ReviewEvent, Error, string>({
    mutationFn: (id) => approvalsService.approve(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}

export function useRejectEvent() {
  const qc = useQueryClient();
  return useMutation<ReviewEvent, Error, { id: string; reason: string }>({
    mutationFn: ({ id, reason }) => approvalsService.reject(id, reason),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}
