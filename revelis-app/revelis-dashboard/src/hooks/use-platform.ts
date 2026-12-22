"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  platformService,
  type PlatformOrganizer,
  type PlatformUsersResult,
  type OrganizerApplication,
  type ApplicationStatus,
  type PlatformEvent,
  type PlatformSettlement,
  type PlatformAnalytics,
  type PlatformStory,
  type PlatformGalleryPhoto,
  type PlatformPayments,
} from "@/lib/api/platform.service";

const ORG_KEY = ["platform", "organizers"] as const;
const USERS_KEY = ["platform", "users"] as const;
const APPLICATIONS_KEY = ["platform", "organizer-applications"] as const;
const PLATFORM_EVENTS_KEY = ["platform", "events"] as const;
const PLATFORM_SETTLEMENTS_KEY = ["platform", "settlements"] as const;
const PLATFORM_ANALYTICS_KEY = ["platform", "analytics"] as const;

export function usePlatformOrganizers() {
  return useQuery<PlatformOrganizer[]>({
    queryKey: ORG_KEY,
    queryFn: () => platformService.listOrganizers(),
  });
}

export function useSetOrganizerStatus() {
  const qc = useQueryClient();
  return useMutation<
    { id: string; status: PlatformOrganizer["status"]; kycVerified: boolean },
    Error,
    { id: string; status: "verified" | "rejected" | "pending" }
  >({
    mutationFn: ({ id, status }) => platformService.setOrganizerStatus(id, status),
    onSuccess: () => qc.invalidateQueries({ queryKey: ORG_KEY }),
  });
}

export function usePlatformUsers() {
  return useQuery<PlatformUsersResult>({
    queryKey: USERS_KEY,
    queryFn: () => platformService.listUsers(),
  });
}

// --- Organizer applications (approval queue) -------------------------------

export function useOrganizerApplications(status?: ApplicationStatus) {
  return useQuery<OrganizerApplication[]>({
    queryKey: [...APPLICATIONS_KEY, status ?? "all"],
    queryFn: () => platformService.listOrganizerApplications(status),
  });
}

export function useApproveApplication() {
  const qc = useQueryClient();
  return useMutation<{ id: string; status: ApplicationStatus }, Error, string>({
    mutationFn: (id) => platformService.approveOrganizerApplication(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: APPLICATIONS_KEY }),
  });
}

export function useRejectApplication() {
  const qc = useQueryClient();
  return useMutation<{ id: string; status: ApplicationStatus }, Error, { id: string; reason: string }>({
    mutationFn: ({ id, reason }) => platformService.rejectOrganizerApplication(id, reason),
    onSuccess: () => qc.invalidateQueries({ queryKey: APPLICATIONS_KEY }),
  });
}

// --- Admin cross-tenant views ----------------------------------------------

export function usePlatformEvents(status?: string, options?: { enabled?: boolean }) {
  return useQuery<PlatformEvent[]>({
    queryKey: [...PLATFORM_EVENTS_KEY, status ?? "all"],
    queryFn: () => platformService.listEvents(status),
    enabled: options?.enabled ?? true,
  });
}

export function useApprovePlatformEvent() {
  const qc = useQueryClient();
  return useMutation<unknown, Error, string>({
    mutationFn: (id) => platformService.approveEvent(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: PLATFORM_EVENTS_KEY }),
  });
}

export function usePlatformSettlements(options?: { enabled?: boolean }) {
  return useQuery<PlatformSettlement[]>({
    queryKey: PLATFORM_SETTLEMENTS_KEY,
    queryFn: () => platformService.listSettlements(),
    enabled: options?.enabled ?? true,
  });
}

export function usePlatformAnalytics(options?: { enabled?: boolean }) {
  return useQuery<PlatformAnalytics>({
    queryKey: PLATFORM_ANALYTICS_KEY,
    queryFn: () => platformService.getAnalytics(),
    enabled: options?.enabled ?? true,
  });
}

export function usePlatformStories(options?: { enabled?: boolean }) {
  return useQuery<PlatformStory[]>({
    queryKey: ["platform", "stories"],
    queryFn: () => platformService.listStories(),
    enabled: options?.enabled ?? true,
  });
}

export function usePlatformGallery(options?: { enabled?: boolean }) {
  return useQuery<PlatformGalleryPhoto[]>({
    queryKey: ["platform", "gallery"],
    queryFn: () => platformService.listGallery(),
    enabled: options?.enabled ?? true,
  });
}

export function usePlatformPayments(options?: { enabled?: boolean }) {
  return useQuery<PlatformPayments>({
    queryKey: ["platform", "payments"],
    queryFn: () => platformService.getPayments(),
    enabled: options?.enabled ?? true,
  });
}
