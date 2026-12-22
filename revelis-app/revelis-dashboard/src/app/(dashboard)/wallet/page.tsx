"use client";

import { useState } from "react";
import { Wallet, ArrowDownLeft, ArrowUpRight, AlertCircle, Loader2, Banknote } from "lucide-react";
import { Card, PageHeader, Badge, DataTable, StatTile, GradientButton, FeatureNote, type Column } from "@/components/ui";
import { TableSkeleton } from "@/components/skeletons";
import { useDelayedLoading } from "@/hooks/use-delayed-loading";
import { useAuthStore } from "@/stores/auth.store";
import { useWallet, useWalletTransactions, useWithdrawals, useRequestWithdrawal } from "@/hooks/use-wallet";
import type { WalletTransaction, Withdrawal, WithdrawalStatus } from "@/lib/api/wallet.service";
import { friendlyMessage } from "@/lib/api";
import { inr } from "@/lib/mock";

const n = (s: string | null | undefined) => Number(s ?? 0);

const wTone: Record<WithdrawalStatus, "amber" | "blue" | "purple" | "green" | "red"> = {
  pending: "amber",
  approved: "blue",
  processing: "purple",
  completed: "green",
  failed: "red",
  rejected: "red",
};

const fmtDate = (iso: string | null) => {
  if (!iso) return "—";
  const d = new Date(iso);
  return isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
};

export default function WalletPage() {
  const slug = useAuthStore((s) => s.workspace?.slug ?? null);
  const walletQ = useWallet();
  const txQ = useWalletTransactions();
  const wdQ = useWithdrawals();
  const showSkeleton = useDelayedLoading(walletQ.isLoading || txQ.isLoading);
  const [withdrawOpen, setWithdrawOpen] = useState(false);

  if (!slug) {
    return (
      <div>
        <PageHeader title="Event Wallet" icon={<Wallet size={20} />} subtitle="Your settled earnings, available to withdraw to your bank." />
        <Card className="text-sm text-text-secondary">The wallet is scoped to an organizer workspace. Sign in as an organizer to view it.</Card>
      </div>
    );
  }

  const wallet = walletQ.data;
  const txns = txQ.data ?? [];
  const withdrawals = wdQ.data ?? [];
  const pendingWithdrawals = withdrawals.filter((w) => w.status === "pending" || w.status === "approved" || w.status === "processing").length;

  const txCols: Column<WalletTransaction>[] = [
    {
      key: "desc",
      header: "Transaction",
      render: (t) => (
        <div className="flex items-center gap-2">
          {t.type === "credit" ? <ArrowDownLeft size={15} className="text-success" /> : <ArrowUpRight size={15} className="text-danger" />}
          <span className="text-text-primary">{t.description}</span>
        </div>
      ),
    },
    { key: "type", header: "Type", render: (t) => <Badge tone={t.type === "credit" ? "green" : "amber"}>{t.type}</Badge> },
    { key: "status", header: "Status", render: (t) => <span className="text-xs text-text-secondary">{t.status}</span> },
    { key: "date", header: "Date", render: (t) => <span className="text-xs">{fmtDate(t.createdAt)}</span> },
    {
      key: "amount",
      header: "Amount",
      className: "text-right",
      render: (t) => <span className={t.type === "credit" ? "text-success" : "text-danger"}>{t.type === "credit" ? "+" : "−"}{inr(n(t.amount))}</span>,
    },
  ];

  const wdCols: Column<Withdrawal>[] = [
    { key: "amount", header: "Amount", render: (w) => <span className="font-medium text-text-primary">{inr(n(w.amount))}</span> },
    { key: "status", header: "Status", render: (w) => <Badge tone={wTone[w.status] ?? "blue"}>{w.status}</Badge> },
    { key: "requested", header: "Requested", render: (w) => <span className="text-xs">{fmtDate(w.requestedAt)}</span> },
    { key: "processed", header: "Processed", render: (w) => <span className="text-xs">{fmtDate(w.processedAt)}</span> },
    { key: "payout", header: "Payout ref", render: (w) => (w.gatewayPayoutId ? <span className="font-mono text-xs text-text-secondary">{w.gatewayPayoutId}</span> : <span className="text-text-muted">—</span>) },
  ];

  return (
    <div>
      <PageHeader title="Event Wallet" icon={<Wallet size={20} />} subtitle="Your settled ticket earnings. Withdraw available funds to your verified bank account." />

      {walletQ.isError ? (
        <Card className="flex items-center gap-2 text-sm text-danger"><AlertCircle size={16} /> {friendlyMessage(walletQ.error)}</Card>
      ) : showSkeleton ? (
        <TableSkeleton cols={5} rows={6} />
      ) : (
        <>
          <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
            <Card glow className="lg:col-span-1">
              <div className="text-xs font-medium text-text-muted">Available balance</div>
              <div className="mt-1 text-4xl font-bold brand-gradient-text">{inr(n(wallet?.availableBalance))}</div>
              <div className="mt-4 flex gap-2">
                <GradientButton onClick={() => setWithdrawOpen(true)} disabled={n(wallet?.availableBalance) < 10}><Banknote size={15} /> Withdraw</GradientButton>
              </div>
            </Card>
            <div className="grid grid-cols-2 gap-3 lg:col-span-2">
              <StatTile label="Pending clearance" value={inr(n(wallet?.pendingBalance))} accent="amber" />
              <StatTile label="Withdrawn to date" value={inr(n(wallet?.withdrawnBalance))} accent="purple" />
              <StatTile label="Pending payouts" value={String(pendingWithdrawals)} accent="blue" />
              <StatTile label="Transactions" value={String(txns.length)} accent="green" />
            </div>
          </div>

          <h3 className="mb-2 text-sm font-semibold text-text-secondary">Wallet transactions</h3>
          <DataTable columns={txCols} rows={txns} empty="No wallet activity yet." />

          <h3 className="mb-2 mt-8 text-sm font-semibold text-text-secondary">Withdrawal requests</h3>
          <DataTable columns={wdCols} rows={withdrawals} empty="No withdrawal requests yet." />
        </>
      )}

      <FeatureNote>Earnings move from <strong>pending</strong> to <strong>available</strong> as events settle. Withdrawals require a KYC-verified organizer profile and a minimum of ₹10, subject to a daily limit.</FeatureNote>

      {withdrawOpen && wallet && (
        <WithdrawModal
          organizerId={wallet.organizerId}
          available={n(wallet.availableBalance)}
          onClose={() => setWithdrawOpen(false)}
        />
      )}
    </div>
  );
}

function WithdrawModal({ organizerId, available, onClose }: { organizerId: string; available: number; onClose: () => void }) {
  const req = useRequestWithdrawal();
  const [amount, setAmount] = useState("");
  const [error, setError] = useState("");

  const submit = () => {
    const value = Number(amount);
    if (!amount || isNaN(value) || value <= 0) return setError("Enter a valid amount.");
    if (value < 10) return setError("Minimum withdrawal is ₹10.");
    if (value > available) return setError("Amount exceeds your available balance.");
    setError("");
    req.mutate({ organizerId, amount: value }, { onSuccess: onClose, onError: (e) => setError(friendlyMessage(e)) });
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="w-full max-w-md" onClick={(e) => e.stopPropagation()}>
        <Card>
          <h2 className="text-lg font-semibold text-text-primary">Withdraw funds</h2>
          <p className="mt-1.5 text-sm text-text-secondary">Request a payout to your verified bank account. Available: <span className="font-medium text-text-primary">{inr(available)}</span></p>
          <label className="mb-1.5 mt-4 block text-xs font-medium text-text-secondary">Amount (₹)</label>
          <div className="flex items-center gap-1 rounded-xl border border-stroke bg-app-elevated px-3 py-2.5 focus-within:border-neon-pink/50">
            <span className="select-none text-text-muted">₹</span>
            <input
              type="number"
              min={10}
              inputMode="numeric"
              autoFocus
              value={amount}
              onChange={(e) => { setAmount(e.target.value); setError(""); }}
              placeholder="0"
              className="w-full bg-transparent text-sm text-text-primary placeholder:text-text-muted focus:outline-none"
            />
          </div>
          {error && <div className="mt-3 flex items-center gap-2 rounded-xl border border-danger/30 bg-danger/[0.07] px-3 py-2 text-xs text-danger"><AlertCircle size={14} /> {error}</div>}
          <div className="mt-6 flex justify-end gap-3">
            <GradientButton outline onClick={onClose}>Cancel</GradientButton>
            <GradientButton onClick={submit} disabled={req.isPending}>{req.isPending ? <><Loader2 size={15} className="animate-spin" /> Requesting…</> : <><Banknote size={15} /> Request payout</>}</GradientButton>
          </div>
        </Card>
      </div>
    </div>
  );
}
