// Presentational types for the payment experience. These are intentionally
// provider-agnostic: nothing here references Razorpay, the backend, or any
// processing logic — so the UI can be wired to any payment infrastructure
// later without component changes.

import type { ComponentType } from 'react';

export interface TicketLine {
  id: string;
  name: string;
  unitPrice: number;
  quantity: number;
  total: number;
  /** People admitted per ticket (Couple = 2, etc.), shown as "Admits N". */
  persons?: number;
}

export type BillRowKind = 'charge' | 'discount' | 'info';

export interface BillRow {
  key: string;
  label: string;
  /** Signed amount in rupees. `null` renders an info-only row (uses `freeLabel`). */
  amount: number | null;
  kind?: BillRowKind;
  /** Original amount shown struck-through next to the value (e.g. a waived fee). */
  strikeFrom?: number;
  /** Replaces the numeric value with a label like "FREE" / "Included". */
  freeLabel?: string;
  hint?: string;
}

export type MethodId = 'upi' | 'card' | 'netbanking' | 'wallet' | 'coins';

/**
 * A UPI app actually installed on this device, as reported by the Razorpay SDK.
 *
 * Everything here comes from the device — including `iconUri`, which is the
 * app's own launcher icon. We never draw our own version of a payment brand's
 * logo: an approximation is wrong the moment a brand changes, and users spot a
 * fake instantly on a payment screen.
 *
 * `packageName` is required, not optional: the SDK validates the package against
 * its own discovered list, so an app we can't name can't be paid with.
 */
export interface UpiApp {
  id: string;
  label: string;
  short: string;
  packageName: string;
  /** `data:image/png;base64,…` from the installed app, or Razorpay's CDN logo. */
  iconUri?: string;
}

export interface PaymentMethod {
  id: Exclude<MethodId, 'upi'>;
  label: string;
  description: string;
  Icon: ComponentType<{ size?: number; color?: string }>;
}

export type PromoStatus = 'idle' | 'applying' | 'applied' | 'error';

export interface PromoState {
  status: PromoStatus;
  code?: string;
  message?: string;
  /** Short label shown when applied, e.g. "Convenience fee waived". */
  savingsLabel?: string;
}
