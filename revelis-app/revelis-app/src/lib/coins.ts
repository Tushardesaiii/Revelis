/**
 * Revelis Coins — naming, formatting and the rupee conversion.
 *
 * One coin is worth exactly ₹1, and that is NOT a free product decision this
 * file can change on its own. The backend's `user_wallets.balance` is a rupee
 * `numeric(14,2)`, and `checkoutWithCoins` compares it 1:1 against the booking's
 * `totalAmount` in rupees (backend/src/modules/consumer/service.ts). So "coins"
 * is the user-facing name for a rupee wallet balance — there is no separate coin
 * unit on the server. Changing COIN_RATE here without changing that comparison
 * would make the app quote a price the server rejects.
 */

/** Rupees per coin. See the note above before touching this. */
export const COIN_RATE = 1;

/**
 * The product name. Previously spelled four different ways across the app
 * ("Reveli Coins", "Rev Coins", "Revelis Coins Wallet", "Event Wallet"), which
 * read as four different features.
 */
export const COINS_LABEL = 'Revelis Coins';
export const COINS_SHORT = 'Coins';

/** Coins needed to cover a rupee amount. Exact — never round a price up. */
export const coinsForAmount = (rupees: number): number => rupees / COIN_RATE;

/**
 * Coins as text. Whole balances read as "1,250"; anything carrying paise keeps
 * its two decimals, because a ticket priced ₹423.60 costs 423.60 coins and
 * rounding it to "424" would misstate what the user is about to spend.
 */
export const formatCoins = (n: number): string => {
  const abs = Math.abs(n);
  const hasFraction = Math.round(abs * 100) % 100 !== 0;
  return abs.toLocaleString('en-IN', {
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: 2,
  });
};

/**
 * Mirrors the server's own affordability check (`currentBalance < orderTotal`
 * → reject) so the UI and the API agree on what is payable. The server stays
 * authoritative; this only exists so the user isn't told to tap Pay to find out.
 */
export const hasEnoughCoins = (balance: number, cost: number): boolean => balance >= cost;

/** How many coins short a balance is. 0 when it covers the cost. */
export const coinShortfall = (balance: number, cost: number): number =>
  Math.max(0, cost - balance);
