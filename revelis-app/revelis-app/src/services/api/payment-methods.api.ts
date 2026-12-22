import { apiRequest } from '@/lib/http/client';
import { ENDPOINTS } from '@/lib/http/endpoints';

// The netbanking banks and wallets the gateway ACTUALLY accepts, fetched from
// the backend (which proxies Razorpay's /methods and caches it).
//
// These are never hardcoded in the app. The set is per-Razorpay-account and
// changes over time — banks get added, merged and retired — and submitting a
// code the gateway doesn't know is rejected at payment time. A bundled list is
// therefore a payment that silently fails for whoever picks the stale entry:
// the app previously shipped `KKBK`, `PUNB`, `CIUB`, `phonepe` and `freecharge`,
// none of which this account accepts. Same rule as UPI app packages, which must
// come from the SDK's own discovery.

export interface NetbankingBank {
  /** Razorpay bank code, passed to the SDK verbatim, e.g. "HDFC". */
  code: string;
  name: string;
}

export interface SupportedPaymentMethods {
  /** Sorted by name, as returned by the backend. */
  netbanking: NetbankingBank[];
  /** Razorpay wallet codes, e.g. ["mobikwik", "payzapp"]. */
  wallets: string[];
  card: boolean;
  upi: boolean;
}

export const paymentMethodsApi = {
  async get(): Promise<SupportedPaymentMethods> {
    const data = await apiRequest<any>(ENDPOINTS.paymentMethods.get, { method: 'GET', auth: false });
    return {
      netbanking: Array.isArray(data?.netbanking)
        ? data.netbanking
            .filter((b: any) => b?.code && b?.name)
            .map((b: any) => ({ code: String(b.code), name: String(b.name) }))
        : [],
      wallets: Array.isArray(data?.wallets) ? data.wallets.map((w: any) => String(w)) : [],
      card: data?.card !== false,
      upi: data?.upi !== false,
    };
  },
};
