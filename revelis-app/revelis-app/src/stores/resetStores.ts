// Single place that wipes every piece of account-scoped state held in memory.
//
// Why this exists: `logout()` used to reset only the auth slice and the Vibes
// profile, which left the previous account's likes, dating matches, wallet
// balance, tickets, notifications and search results live in memory. Signing
// into a different account on the same device inherited all of it until each
// store happened to refetch.
//
// IMPORTANT: this module must NOT import `auth.store` — auth imports *this*,
// and the reverse edge would close an import cycle. Auth resets its own slice
// inline; this handles everything else.
//
// Also deliberately excluded:
//  - `tabbar.store`  — pure UI (scroll offset / visibility). Resetting it mid
//                      transition causes a visible jump and leaks nothing.
//  - `search.filters` — city is a persisted *device* preference, and
//                      `auth.logout()` preserves city for the same reason.
//                      `search.reset()` clears results/suggestions only.

import { useBookingStore } from './booking.store';
import { useLikesStore } from './likes.store';
import { useNotificationsStore } from './notifications.store';
import { useSearchStore } from './search.store';
import { useStoriesStore } from './stories.store';
import { useVibesStore } from './vibes.store';
import { useVibesProfileStore } from './vibesProfile.store';
import { useWalletStore } from './wallet.store';

/**
 * Reset every account-scoped store except auth.
 *
 * Call this from BOTH exit paths — an explicit `logout()` and the network
 * layer's unauthorized handler (token refresh failed) — so an expired session
 * leaves exactly as little behind as a deliberate sign-out.
 */
export function resetAccountStores(): void {
  useBookingStore.getState().reset();
  useLikesStore.getState().reset();
  useNotificationsStore.getState().reset();
  useSearchStore.getState().reset();
  useStoriesStore.getState().reset();
  useVibesStore.getState().reset();
  useVibesProfileStore.getState().reset();
  useWalletStore.getState().reset();
}
