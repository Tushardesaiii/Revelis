"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { walletService, type OrganizerWallet, type Withdrawal } from "@/lib/api/wallet.service";

const WALLET = ["organizer-wallet"] as const;
const TXNS = ["organizer-wallet-txns"] as const;
const WITHDRAWALS = ["organizer-withdrawals"] as const;

export function useWallet() {
  return useQuery({ queryKey: WALLET, queryFn: () => walletService.get() });
}

export function useWalletTransactions() {
  return useQuery({ queryKey: TXNS, queryFn: () => walletService.transactions({ limit: 100 }) });
}

export function useWithdrawals() {
  return useQuery({ queryKey: WITHDRAWALS, queryFn: () => walletService.withdrawals({ limit: 100 }) });
}

export function useRequestWithdrawal() {
  const qc = useQueryClient();
  return useMutation<Withdrawal, Error, { organizerId: string; amount: number }>({
    mutationFn: ({ organizerId, amount }) => walletService.requestWithdrawal(organizerId, amount),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: WALLET });
      qc.invalidateQueries({ queryKey: TXNS });
      qc.invalidateQueries({ queryKey: WITHDRAWALS });
    },
  });
}

export type { OrganizerWallet };
