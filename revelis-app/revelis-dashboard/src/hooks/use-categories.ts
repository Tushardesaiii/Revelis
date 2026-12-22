"use client";

import { useQuery } from "@tanstack/react-query";
import { categoriesService } from "@/lib/api";
import { qk } from "@/lib/query/keys";

// The platform's canonical category list — same source the mobile app's
// Interest DNA picker uses. Cached for the session; this list changes rarely.
export function useCategories() {
  return useQuery({
    queryKey: qk.categories.all,
    queryFn: () => categoriesService.list(),
    staleTime: 60 * 60 * 1000,
  });
}
