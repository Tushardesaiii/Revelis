import { apiRequest } from "./client";
import { ENDPOINTS } from "./endpoints";
import type { SOSStatus, SOSContact } from "@/lib/types";

// Backend issue categories are broader than the app's display types — the page
// maps unknown ones (crowd/emergency/other) to a generic icon.
export type SosCategory = "medical" | "harassment" | "security" | "lost" | "crowd" | "emergency" | "other";
export type SosSeverity = "low" | "medium" | "high" | "critical";

export interface BackendSosAlert {
  id: string;
  status: SOSStatus;
  type: SosCategory | string;
  severity: SosSeverity | string;
  details: string | null;
  zone: string | null;
  location: { lat: number | null; lng: number | null };
  eventId: string | null;
  eventTitle: string | null;
  userId: string | null;
  userName: string | null;
  userPhone: string | null;
  trustedContacts: SOSContact[];
  raisedAt: string;
  acknowledgedAt: string | null;
  resolvedAt: string | null;
  respondedInSec: number | null;
}

export const sosService = {
  list(params?: { eventId?: string; status?: SOSStatus }): Promise<BackendSosAlert[]> {
    return apiRequest<BackendSosAlert[]>(ENDPOINTS.sos.alerts, { tenant: true, query: params });
  },
  updateStatus(id: string, status: SOSStatus): Promise<BackendSosAlert> {
    return apiRequest<BackendSosAlert>(ENDPOINTS.sos.alertStatus(id), { method: "PATCH", tenant: true, body: { status } });
  },
};
