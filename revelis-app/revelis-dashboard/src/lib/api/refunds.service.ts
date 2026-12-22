import { apiRequest } from "./client";
import { ENDPOINTS } from "./endpoints";

// Tenant-wide refund requests (Owner/Admin scope). `amount`/`currency` come
// from the linked payment transaction; amount is a decimal-rupee string.
export interface BackendRefund {
  id: string;
  amount: string;
  status: string; // gateway state: created | processed | failed | pending …
  approvalStatus: "pending" | "approved" | "rejected" | string;
  reason: string | null;
  rejectionReason: string | null;
  razorpayRefundId: string;
  createdAt: string;
  currency: string;
  paymentTransactionId: string;
  bookingOrderId: string;
  orderNumber: string;
  eventId: string;
  eventTitle: string | null;
  purchaserName: string | null;
}

export const refundsService = {
  list(params?: { approvalStatus?: string; page?: number; limit?: number }): Promise<BackendRefund[]> {
    return apiRequest<BackendRefund[]>(ENDPOINTS.refunds.list, { tenant: true, query: params });
  },
  approve(id: string): Promise<BackendRefund> {
    return apiRequest<BackendRefund>(ENDPOINTS.refunds.approve(id), { method: "POST", tenant: true });
  },
  reject(id: string, rejectionReason?: string): Promise<BackendRefund> {
    return apiRequest<BackendRefund>(ENDPOINTS.refunds.reject(id), {
      method: "POST",
      tenant: true,
      body: { rejectionReason },
    });
  },
};
