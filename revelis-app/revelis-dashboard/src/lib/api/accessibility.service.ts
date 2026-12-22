import { apiRequest } from "./client";
import { ENDPOINTS } from "./endpoints";

export interface AccessZone {
  id: string;
  eventId: string;
  name: string;
  gate: string | null;
  total: number;
  used: number;
}

export type AccessRequestStatus = "pending" | "confirmed" | "cancelled";

export interface AccessRequest {
  id: string;
  eventId: string;
  attendeeName: string;
  contact: string | null;
  need: string;
  gate: string | null;
  status: AccessRequestStatus;
  notes: string | null;
  createdAt: string;
}

export const accessibilityService = {
  // Zones
  listZones(eventId: string): Promise<AccessZone[]> {
    return apiRequest<AccessZone[]>(ENDPOINTS.accessibility.zonesList, { tenant: true, query: { eventId } });
  },
  createZone(body: { eventId: string; name: string; gate?: string | null; total: number; used?: number }): Promise<AccessZone> {
    return apiRequest<AccessZone>(ENDPOINTS.accessibility.zonesCreate, { method: "POST", tenant: true, body });
  },
  updateZone(id: string, body: Partial<{ name: string; gate: string | null; total: number; used: number }>): Promise<AccessZone> {
    return apiRequest<AccessZone>(ENDPOINTS.accessibility.zoneDetail(id), { method: "PATCH", tenant: true, body });
  },
  removeZone(id: string): Promise<AccessZone> {
    return apiRequest<AccessZone>(ENDPOINTS.accessibility.zoneDetail(id), { method: "DELETE", tenant: true });
  },

  // Requests
  listRequests(eventId: string): Promise<AccessRequest[]> {
    return apiRequest<AccessRequest[]>(ENDPOINTS.accessibility.requestsList, { tenant: true, query: { eventId } });
  },
  createRequest(body: { eventId: string; attendeeName: string; need: string; gate?: string | null; contact?: string | null }): Promise<AccessRequest> {
    return apiRequest<AccessRequest>(ENDPOINTS.accessibility.requestsCreate, { method: "POST", tenant: true, body });
  },
  updateRequest(id: string, body: Partial<{ status: AccessRequestStatus; gate: string | null; need: string; attendeeName: string; notes: string | null }>): Promise<AccessRequest> {
    return apiRequest<AccessRequest>(ENDPOINTS.accessibility.requestDetail(id), { method: "PATCH", tenant: true, body });
  },
  removeRequest(id: string): Promise<AccessRequest> {
    return apiRequest<AccessRequest>(ENDPOINTS.accessibility.requestDetail(id), { method: "DELETE", tenant: true });
  },
};
