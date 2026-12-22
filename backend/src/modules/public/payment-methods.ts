import { RazorpayClient } from '../../lib/razorpay.js';
import { logger } from '../../lib/logger.js';

/**
 * The payment methods this Razorpay account actually accepts, shaped for the
 * app's method picker.
 *
 * Why this exists: netbanking bank codes and wallet codes are per-account and
 * change over time. A code the gateway doesn't know is rejected at submit, so a
 * bank hardcoded in the app is a payment that fails for whoever picks it. The
 * app therefore renders whatever this returns rather than a bundled list.
 */
export interface PublicPaymentMethods {
  /** Netbanking banks as `{ code, name }`, sorted by name. */
  netbanking: Array<{ code: string; name: string }>;
  /** Wallet codes Razorpay has enabled, e.g. `['mobikwik', 'payzapp']`. */
  wallets: string[];
  card: boolean;
  upi: boolean;
}

// Razorpay's method set moves on the order of weeks, and every consumer opening
// checkout would otherwise hit the gateway. Cache in-process; a cold start or an
// expiry re-fetches. `stale` is kept separately so an outage serves the last
// known-good list instead of an empty picker.
const TTL_MS = 6 * 60 * 60 * 1000; // 6 hours
let cache: { data: PublicPaymentMethods; expiresAt: number } | null = null;
let stale: PublicPaymentMethods | null = null;
let inFlight: Promise<PublicPaymentMethods> | null = null;

function shape(raw: any): PublicPaymentMethods {
  const nb = raw?.netbanking ?? {};
  const netbanking = Object.entries(nb)
    .filter(([code, name]) => !!code && typeof name === 'string' && !!name)
    .map(([code, name]) => ({ code, name: name as string }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const walletMap = raw?.wallet ?? {};
  const wallets = Object.entries(walletMap)
    .filter(([, enabled]) => enabled === true)
    .map(([code]) => code)
    .sort();

  return {
    netbanking,
    wallets,
    card: raw?.card === true,
    upi: raw?.upi === true,
  };
}

export async function getSupportedMethods(): Promise<PublicPaymentMethods> {
  if (cache && cache.expiresAt > Date.now()) return cache.data;
  // Collapse a thundering herd on expiry into one upstream call.
  if (inFlight) return inFlight;

  inFlight = (async () => {
    try {
      const raw = await RazorpayClient.getInstance().fetchMethods();
      const data = shape(raw);
      // An empty bank list means the response shape changed or the account has
      // netbanking off; either way it's not worth caching over a good one.
      if (data.netbanking.length === 0 && stale) {
        logger.warn('[payment-methods] Razorpay returned no netbanking banks; serving cached list');
        return stale;
      }
      cache = { data, expiresAt: Date.now() + TTL_MS };
      stale = data;
      logger.info('[payment-methods] Refreshed from Razorpay', {
        banks: data.netbanking.length,
        wallets: data.wallets.length,
      });
      return data;
    } catch (error: any) {
      // Never fail the picker over this: last-known-good beats an empty list,
      // and an empty list beats a 500 that breaks the whole checkout screen.
      logger.error('[payment-methods] Fetch failed', { error: error?.message });
      if (stale) return stale;
      return { netbanking: [], wallets: [], card: true, upi: true };
    } finally {
      inFlight = null;
    }
  })();

  return inFlight;
}
