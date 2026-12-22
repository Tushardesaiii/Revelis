# Revelis — Payments & Money Movement

Authoritative map of how money is tracked across Revelis, what the dashboard/admin
UI surfaces, and exactly which backend endpoints power each screen. This is the
most sensitive part of the product — treat every change here as financial-grade.

Last updated: 2026-06-28.

---

## 1. Money units — READ THIS FIRST

Two different conventions coexist. Mixing them up corrupts amounts.

| Domain | Storage | Example | Convert for display |
| --- | --- | --- | --- |
| **Settlements** (`settlements` table) and the **ledger** (`ledger_*`, bigint) | **paise** (integer minor units) | `499900` = ₹4,999 | `paise / 100` |
| **Payments / refunds / wallet / withdrawals / booking orders** (`numeric(14,2)`) | **decimal rupees, as strings** | `"4999.00"` | `Number(value)` |

- Dashboard `inr(n)` / `compactInr(n)` expect a **rupee number**.
- Settlements page divides by 100 (`rupees = paise => paise/100`).
- Refunds/Wallet/Reconciliation pages use `Number(stringAmount)` (already rupees).
- Razorpay APIs use **paise**; the reconciliation engine converts local decimals
  with `Math.round(parseFloat(amount) * 100)` before comparing.

---

## 2. Dashboard payment surfaces (revelis-dashboard)

All payment pages are **organizer / tenant-scoped** and require an active workspace
(`x-tenant-slug`). Superadmin (demo-only auth, no workspace) sees a "scoped to an
organizer workspace" notice — these pages are intentionally not platform-wide yet.

| Page | Route | Nav role | Status | Data source |
| --- | --- | --- | --- | --- |
| Settlements | `/payouts` | both | **Real** | `/settlements*` |
| Refunds | `/refunds` | organizer | **Real (wired this pass)** | `/admin/refunds*` |
| Event Wallet | `/wallet` | organizer | **Real (wired this pass)** | `/organizer/wallet*`, `/organizer/withdrawals` |
| Reconciliation | `/reconciliation` | organizer | **Real (wired this pass)** | `/admin/reconciliation/*` |
| Analytics (revenue) | `/analytics` | both | Real | `/tenants/{slug}/analytics`, `/dashboard`, `/top-events` |
| Overview (GMV/refund tiles) | `/` | both | Real | analytics hooks |

Frontend wiring layers (mirrors the proven `settlements` pattern):

- **Services** (`src/lib/api/*.service.ts`) — thin `apiRequest` wrappers, own their types.
  - `wallet.service.ts` — `OrganizerWallet`, `WalletTransaction`, `Withdrawal`.
  - `refunds.service.ts` — `BackendRefund`, `list/approve/reject`.
  - `reconciliation.service.ts` — `ReconciliationReport`, `reports/run`.
  - `settlements.service.ts` — `BackendSettlement` (pre-existing).
- **Hooks** (`src/hooks/use-*.ts`) — TanStack Query, invalidate on mutation.
  - `use-wallet.ts`, `use-refunds.ts`, `use-reconciliation.ts`, `use-settlements.ts`.
- **Pages** — loading skeletons (`useDelayedLoading` + `TableSkeleton`), error cards
  (`friendlyMessage`), empty states, and confirm dialogs for money-moving actions.

No mock data remains in these pages. The dead mock arrays (`refunds`, `reconEntries`,
`walletBalance`, `walletTxns`) were removed from `src/lib/mock.ts`.

---

## 3. Backend payment API reference

Framework: Hono + Drizzle (PostgreSQL). Mounted in `backend/src/routes/index.ts`.
Gateway: Razorpay (`backend/src/lib/razorpay.ts`). Double-entry ledger under
`backend/src/modules/finance/`.

### Customer payments — mounted at `/payments` (user + tenant)
`POST /create-order`, `POST /orders`, `POST /capture`, `POST /verify`,
`POST /refund`, `GET /history`, `POST /refunds`, `GET /refunds`,
`GET /refunds/:id`, `GET /:id`, `GET /:id/timeline`, `POST /:id/sync`,
`POST /webhooks/razorpay` (public, signature-verified),
`POST /withdrawals/callback` (public).

### Organizer wallet — mounted at `/organizer` (organizer profile required)
- `GET  /wallet` → `organizer_wallets` row (available/pending/withdrawn, decimal rupees)
- `GET  /wallet/transactions` → `organizer_wallet_transactions` (credit/debit)
- `POST /withdrawals` → request payout. Body `{ organizerId, amount }`, **amount in rupees**,
  min ₹10, daily cap ₹50,000, KYC-verified organizers only.
- `GET  /withdrawals` → organizer's withdrawal history

### Settlements (cheque payouts) — mounted at `/settlements` (event manager)
- `GET  /` · `POST /generate` (advance + final from sales) · `PATCH /:id/status` · `DELETE /:id`

### Admin / finance — mounted at `/admin` (requires `tenant.manage`: owner/admin)
- `GET  /refunds` — **tenant-wide refund list (added this pass)**; optional `?approvalStatus=`
- `POST /refunds/:id/approve` · `POST /refunds/:id/reject` (body `{ rejectionReason }`)
- `POST /reconciliation/run` · `GET /reconciliation/reports`
- `GET  /ledger` · `GET /ledger/transactions`
- `POST /settlements/run` · `GET /settlements/reports` · `POST /settlements/generate`
  · `POST /settlements/:id/approve` · `POST /settlements/:id/reject`
- `GET  /withdrawals` · `POST /withdrawals/:id/process`
- `POST /payments/integrity-check`
- Disputes: `GET /disputes`, `GET /disputes/:id`, `POST /disputes/:id/evidence`, `POST /disputes/:id/resolve`
- Promotions: `POST /promotions`, `GET /promotions`, `POST /promotions/apply`, `POST /promotions/reverse`
- Booking adjustments: cancel event, upgrade/downgrade/reschedule booking

### Finance ledger — mounted at `/finance` (admin)
Trial balance, general ledger, account/organizer statements, escrow/revenue/tax
reports, reconciliation, integrity check, projections, wallet recalculation.

---

## 4. Key tables

- `payment_orders`, `payment_transactions`, `payment_refunds` (`numeric(14,2)`),
  `payment_lifecycle_events`, `reconciliation_reports`, `payment_disputes`,
  `payment_dispute_evidence`, `promotions`, `payment_webhook_events`,
  `payment_audit_logs` — `backend/src/db/schema/payments.ts`
- `organizer_wallets`, `organizer_wallet_transactions`, `withdrawal_requests`,
  `settlement_runs`, `ledger_*` — `backend/src/db/schema/ledger.ts`
- `settlements` (paise, bigint) — `backend/src/modules/settlements/schema.ts`
- `booking_orders` — `backend/src/db/schema/booking-orders.ts`

---

## 5. Refund lifecycle (dashboard view)

`approvalStatus`: `pending → approved | rejected` (the human decision).
`status`: Razorpay refund state (`created → processed | failed`).

- Organizer owner/admin sees all tenant refunds at `/refunds`.
- **Approve** → `POST /admin/refunds/:id/approve` → pushes the refund to the gateway.
- **Reject** → `POST /admin/refunds/:id/reject` with an optional reason (recorded).

---

## 6. Reconciliation

`POST /admin/reconciliation/run` pulls the last 24h of Razorpay payments + refunds and
compares them to local records, producing `reconciliation_reports` rows with a
`discrepancyType` (`missing_capture`, `amount_mismatch`, `currency_mismatch`,
`duplicate_capture`, `orphaned_payment`, `orphaned_refund`) and a `details` blob.
The page lists open/total discrepancies and lets an admin trigger a run.

---

## 7. Changes made in this pass

1. **Backend** — added `GET /admin/refunds` (`listRefundsAdmin`) returning tenant
   refunds joined through transaction → order → booking → event/purchaser, with an
   optional `approvalStatus` filter. Registered in `payments/routes.ts`.
2. **Backend** — fixed a latent missing-import bug: `paymentRefunds` (plus
   `bookingOrders`, `events`, `users`) were used by `getCustomerRefunds` but not
   imported in `payments/controller.ts`; now imported.
3. **Dashboard** — new services + hooks + fully wired pages for Refunds, Wallet,
   Reconciliation (loading/empty/error states, money formatting, confirm dialogs,
   working approve/reject, withdrawal request, run-reconciliation).
4. **Dashboard** — moved Refunds/Wallet/Reconciliation nav from `superadmin` (demo)
   to `organizer` (matches the real tenant-scoped endpoints).
5. **Dashboard** — removed dead mock arrays from `src/lib/mock.ts`.

---

## 8. Verification

- Sign in as an organizer with a workspace (`seed:organizer`) so `x-tenant-slug` is set.
- Wallet: `GET /organizer/wallet` must return a row (auto-created on first call).
  Withdraw requires a KYC-verified organizer + balance ≥ ₹10.
- Refunds: needs `payment_refunds` rows; approve/reject require owner/admin role.
- Reconciliation: "Run reconciliation" calls Razorpay (test or live keys must be set).
- Typecheck: dashboard `npx tsc --noEmit` is clean. Backend has pre-existing,
  unrelated `tsc` errors (it runs via `tsx`); the payments additions follow existing
  patterns and add no new error categories.

---

## 9. Not yet wired / future work

- **Superadmin platform-wide rollup** — admin payment endpoints are tenant-scoped;
  cross-tenant aggregation would need new platform endpoints + real superadmin auth.
- **No dashboard UI yet** for: disputes/chargebacks, promotions/coupons, the
  ledger/finance reports (trial balance, escrow, tax), and admin withdrawal
  processing (`POST /admin/withdrawals/:id/process`). Backend exists for all.
- `settlements` (manual cheque module) and `settlement_runs` (ledger-posting batch)
  are two distinct mechanisms — keep them straight when extending payouts.
