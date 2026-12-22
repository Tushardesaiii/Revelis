import { apiRequest } from "./client";
import { ENDPOINTS } from "./endpoints";

// Organizer wallet + withdrawals. All money fields are decimal-rupee strings
// (e.g. "1499.00"), NOT paise — coerce with Number() before formatting.

export interface OrganizerWallet {
  id: string;
  tenantId: string;
  organizerId: string;
  availableBalance: string;
  pendingBalance: string;
  withdrawnBalance: string;
  updatedAt: string;
}

export type WalletTxnType = "credit" | "debit";

export interface WalletTransaction {
  id: string;
  type: WalletTxnType;
  status: string;
  amount: string;
  currency: string;
  referenceType: string;
  referenceId: string;
  description: string;
  createdAt: string;
}

export type WithdrawalStatus =
  | "pending"
  | "approved"
  | "processing"
  | "completed"
  | "failed"
  | "rejected";

export interface Withdrawal {
  id: string;
  tenantId: string;
  organizerId: string;
  amount: string;
  status: WithdrawalStatus;
  requestedAt: string;
  processedAt: string | null;
  gatewayPayoutId: string | null;
  gatewayStatus: string | null;
  errorMessage: string | null;
  updatedAt: string;
}

export const walletService = {
  get(): Promise<OrganizerWallet> {
    return apiRequest<OrganizerWallet>(ENDPOINTS.wallet.get, { tenant: true });
  },
  transactions(params?: { page?: number; limit?: number }): Promise<WalletTransaction[]> {
    return apiRequest<WalletTransaction[]>(ENDPOINTS.wallet.transactions, { tenant: true, query: params });
  },
  withdrawals(params?: { page?: number; limit?: number }): Promise<Withdrawal[]> {
    return apiRequest<Withdrawal[]>(ENDPOINTS.wallet.withdrawalsList, { tenant: true, query: params });
  },
  // amount is in rupees (backend min ₹10).
  requestWithdrawal(organizerId: string, amount: number): Promise<Withdrawal> {
    return apiRequest<Withdrawal>(ENDPOINTS.wallet.withdrawalsCreate, {
      method: "POST",
      tenant: true,
      body: { organizerId, amount },
    });
  },
};
