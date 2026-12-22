"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { organizersService, type OrganizerProfileInput } from "@/lib/api/organizers.service";
import { useAuthStore } from "@/stores/auth.store";
import { qk } from "@/lib/query/keys";
import type { BackendOrganizer } from "@/lib/api";

/** The signed-in organizer's own profile (null until created). Skipped for superadmin. */
export function useMyOrganizer() {
  const role = useAuthStore((s) => s.user?.role);
  const hydrated = useAuthStore((s) => s.hydrated);
  return useQuery({
    queryKey: qk.organizer.me,
    queryFn: () => organizersService.myProfile(),
    enabled: hydrated && role === "organizer",
    staleTime: 60_000,
  });
}

export function useCreateOrganizer() {
  const qc = useQueryClient();
  return useMutation<BackendOrganizer, Error, OrganizerProfileInput>({
    mutationFn: (input) => organizersService.create(input),
    onSuccess: (org) => qc.setQueryData(qk.organizer.me, org),
  });
}

export function useUpdateOrganizer(slug: string | undefined, lastKnownUpdatedAt: string | undefined) {
  const qc = useQueryClient();
  return useMutation<BackendOrganizer, Error, OrganizerProfileInput>({
    mutationFn: (input) => organizersService.update(slug!, lastKnownUpdatedAt!, input),
    onSuccess: (org) => {
      qc.setQueryData(qk.organizer.me, org);
      void qc.invalidateQueries({ queryKey: qk.organizer.me });
    },
  });
}
