"use client";

import { useQuery } from "@tanstack/react-query";
import { analyticsService } from "@/lib/api/analytics.service";
import { useAuthStore } from "@/stores/auth.store";

function useWorkspaceSlug() {
  return useAuthStore((s) => s.workspace?.slug ?? null);
}

export function useAnalyticsDashboard() {
  const slug = useWorkspaceSlug();
  return useQuery({
    queryKey: ["analytics", "dashboard", slug],
    queryFn: () => analyticsService.dashboard(slug!),
    enabled: !!slug,
    refetchInterval: 60_000, // light live refresh
  });
}

export function useTenantAnalytics() {
  const slug = useWorkspaceSlug();
  return useQuery({
    queryKey: ["analytics", "timeseries", slug],
    queryFn: () => analyticsService.analytics(slug!),
    enabled: !!slug,
  });
}

export function useTopEvents() {
  const slug = useWorkspaceSlug();
  return useQuery({
    queryKey: ["analytics", "top-events", slug],
    queryFn: () => analyticsService.topEvents(slug!),
    enabled: !!slug,
  });
}

export function useUpcomingEvents() {
  const slug = useWorkspaceSlug();
  return useQuery({
    queryKey: ["analytics", "upcoming-events", slug],
    queryFn: () => analyticsService.upcomingEvents(slug!),
    enabled: !!slug,
  });
}

export function useWorkspaceSlugValue() {
  return useWorkspaceSlug();
}
