import { apiRequest } from "./client";
import { ENDPOINTS } from "./endpoints";

// Reconciliation discrepancy reports produced by the engine that compares
// local payment/refund records against Razorpay over the last 24h.
export type ReconDiscrepancyType =
  | "missing_capture"
  | "amount_mismatch"
  | "currency_mismatch"
  | "duplicate_capture"
  | "orphaned_payment"
  | "orphaned_refund"
  | string;

export interface ReconciliationReport {
  id: string;
  tenantId: string;
  paymentTransactionId: string | null;
  razorpayPaymentId: string | null;
  status: string; // 'open' | 'resolved' …
  discrepancyType: ReconDiscrepancyType;
  details: Record<string, unknown> & {
    message?: string;
    localAmount?: string | number;
    rzpAmount?: string | number;
    localCurrency?: string;
    rzpCurrency?: string;
  };
  createdAt: string;
}

export interface ReconciliationRunResult {
  success: boolean;
  anomaliesCount: number;
  reports: ReconciliationReport[];
}

export const reconciliationService = {
  reports(params?: { page?: number; limit?: number }): Promise<ReconciliationReport[]> {
    return apiRequest<ReconciliationReport[]>(ENDPOINTS.reconciliation.reports, { tenant: true, query: params });
  },
  run(): Promise<ReconciliationRunResult> {
    return apiRequest<ReconciliationRunResult>(ENDPOINTS.reconciliation.run, { method: "POST", tenant: true });
  },
};
