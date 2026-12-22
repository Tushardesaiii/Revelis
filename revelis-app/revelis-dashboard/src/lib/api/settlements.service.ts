import { apiRequest } from "./client";
import { ENDPOINTS } from "./endpoints";
import type { SettlementStatus } from "@/lib/types";

// Backend settlement row (money fields in PAISE).
export interface BackendSettlement {
  id: string;
  tenantId: string;
  eventId: string;
  eventTitle: string | null;
  type: "advance" | "final";
  grossSales: number;
  platformFee: number;
  refunds: number;
  netPayable: number;
  chequeNo: string | null;
  scheduledDate: string | null;
  status: SettlementStatus;
  createdAt: string;
  updatedAt: string;
}

export const settlementsService = {
  list(params?: { eventId?: string; status?: SettlementStatus }): Promise<BackendSettlement[]> {
    return apiRequest<BackendSettlement[]>(ENDPOINTS.settlements.list, { tenant: true, query: params });
  },
  generate(eventId: string): Promise<BackendSettlement[]> {
    return apiRequest<BackendSettlement[]>(ENDPOINTS.settlements.generate, { method: "POST", tenant: true, body: { eventId } });
  },
  updateStatus(id: string, status: SettlementStatus, chequeNo?: string | null): Promise<BackendSettlement> {
    return apiRequest<BackendSettlement>(ENDPOINTS.settlements.status(id), { method: "PATCH", tenant: true, body: { status, chequeNo } });
  },
  remove(id: string): Promise<BackendSettlement> {
    return apiRequest<BackendSettlement>(ENDPOINTS.settlements.detail(id), { method: "DELETE", tenant: true });
  },
};
