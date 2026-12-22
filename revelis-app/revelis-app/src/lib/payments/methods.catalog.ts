// The single source of truth for which payment methods exist and how they're
// labelled. Both money-in surfaces read from here — event checkout (buy a
// ticket) and wallet top-up (buy coins) — so a method added or renamed once
// shows up in both. They previously drifted: checkout offered UPI/card/
// netbanking/wallet/coins while the wallet hardcoded UPI and nothing else.
//
// Bank/wallet codes are Razorpay's own identifiers and are passed to the SDK
// verbatim. Don't invent one — an unrecognised code is rejected at submit.

import { CreditCard, Landmark, Wallet, Coins } from 'lucide-react-native';
import type { MethodId, PaymentMethod, UpiApp } from '@/components/payments/types';
import type { InstalledUpiApp } from './razorpay.provider';
import { COINS_LABEL } from '@/lib/coins';

// NOTE: there is deliberately no bank or wallet list in this file. Those codes
// are per-Razorpay-account and change over time, so they're fetched live from
// `/public/payment-methods` (see `usePaymentMethods`). The hardcoded lists that
// used to live here shipped `KKBK`, `PUNB`, `CIUB`, `BKID`, `phonepe`,
// `freecharge` and `jiomoney` — every one of them rejected by the gateway at
// submit, i.e. a guaranteed failure for whoever picked it.

/** Ordering hint for the bank tiles shown before a user searches.
 *
 *  Presentation only — the picker intersects this with the gateway's live list,
 *  so a code Razorpay retires quietly stops appearing instead of becoming an
 *  unpayable tile. Codes verified against this account's `/methods` response;
 *  note `PUNB_R` (not `PUNB`) and that Kotak/`KKBK` is NOT offered at all. */
export const POPULAR_BANK_CODES = ['HDFC', 'ICIC', 'SBIN', 'UTIB', 'IDFB', 'PUNB_R'];

/** Display names for Razorpay's wallet codes, which `/methods` returns without
 *  any label of their own. Unknown codes fall back to a prettified form rather
 *  than being dropped — the gateway accepting the code is what matters. */
const WALLET_LABELS: Record<string, string> = {
  mobikwik: 'Mobikwik',
  payzapp: 'PayZapp',
  olamoney: 'Ola Money',
  airtelmoney: 'Airtel Money',
  freecharge: 'Freecharge',
  jiomoney: 'JioMoney',
  phonepe: 'PhonePe',
  paytm: 'Paytm',
  amazonpay: 'Amazon Pay',
};

export function walletLabel(code: string): string {
  return WALLET_LABELS[code] ?? code.charAt(0).toUpperCase() + code.slice(1);
}

const CARD_ROW: PaymentMethod = {
  id: 'card',
  label: 'Credit / Debit Card',
  description: 'Visa, Mastercard, RuPay & Amex',
  Icon: CreditCard,
};
const NETBANKING_ROW: PaymentMethod = {
  id: 'netbanking',
  label: 'Net Banking',
  description: 'All major Indian banks',
  Icon: Landmark,
};
const WALLET_ROW: PaymentMethod = {
  id: 'wallet',
  label: 'Wallets',
  description: 'Mobikwik, Airtel, Ola Money & more',
  Icon: Wallet,
};
const COINS_ROW: PaymentMethod = {
  id: 'coins',
  label: COINS_LABEL,
  description: 'Use your in-app coin balance',
  Icon: Coins,
};

/** Method rows for spending coins as well as real money (event checkout). */
export const CHECKOUT_METHOD_ROWS: PaymentMethod[] = [
  CARD_ROW,
  NETBANKING_ROW,
  WALLET_ROW,
  COINS_ROW,
];

/** Method rows for buying coins (wallet top-up).
 *
 *  Coins are deliberately absent: a top-up is where real money ENTERS the
 *  system, so paying for it out of the same balance it credits is a no-op that
 *  can only ever fail server-side. Every other method carries over unchanged. */
export const TOPUP_METHOD_ROWS: PaymentMethod[] = [CARD_ROW, NETBANKING_ROW, WALLET_ROW];

/** What each method currently has selected, for the row subtitles. */
export interface MethodStatus {
  /** Last four digits, once the card form is complete. */
  cardLast4?: string;
  /** Chosen bank's display name. */
  bankName?: string;
  /** Chosen wallet's display name. */
  walletName?: string;
  /** Coins subtitle, e.g. "Balance 1,200 · costs 900". */
  coinsNote?: string;
}

/** Reflects each method's current selection in its own row subtitle.
 *
 *  Every non-UPI method is configured in a bottom sheet opened by tapping its
 *  row, so the row has to say what's selected — otherwise the only way to see
 *  your own choice is to reopen the sheet. This replaces the inline subforms
 *  that used to sit under the list (below the pay button, which is what let
 *  people tap Pay before filling anything in). */
export function withMethodStatus(rows: PaymentMethod[], status: MethodStatus): PaymentMethod[] {
  return rows.map((row) => {
    if (row.id === 'card' && status.cardLast4) {
      return { ...row, description: `Card ending ${status.cardLast4} · Tap to edit` };
    }
    if (row.id === 'netbanking' && status.bankName) {
      return { ...row, description: `${status.bankName} · Tap to change` };
    }
    if (row.id === 'wallet' && status.walletName) {
      return { ...row, description: `${status.walletName} · Tap to change` };
    }
    if (row.id === 'coins' && status.coinsNote) {
      return { ...row, description: status.coinsNote };
    }
    return row;
  });
}

/** Methods whose details are confirmed in a bottom sheet rather than inline.
 *  UPI is the exception: its app tiles sit in the list itself, because picking
 *  an app IS the whole decision and it hands straight off to that app. */
export function hasSheet(method: MethodId): boolean {
  return method === 'card' || method === 'netbanking' || method === 'wallet' || method === 'coins';
}

export const CTA_LABEL: Record<MethodId, string> = {
  upi: 'Pay via UPI',
  card: 'Pay via Card',
  netbanking: 'Pay via Bank',
  wallet: 'Pay via Wallet',
  coins: 'Pay via Coins',
};

/** Normalises the SDK's installed-app list into the picker's shape.
 *
 *  The package name is the identity: it's unique, and it's exactly what gets
 *  handed to the SDK at pay time. Apps without one are dropped — the SDK
 *  validates the package against its own discovered list, so an app we can't
 *  name can't be paid with anyway. */
export function mapUpiApps(apps: InstalledUpiApp[] | null | undefined): UpiApp[] {
  return (apps ?? [])
    .filter((app) => !!app.packageName)
    .map((app) => ({
      id: app.packageName,
      label: app.appName || app.packageName,
      short: app.appName || app.packageName,
      packageName: app.packageName,
      iconUri: app.iconUri,
    }));
}
