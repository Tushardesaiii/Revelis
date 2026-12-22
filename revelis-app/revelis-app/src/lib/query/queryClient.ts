// Global TanStack Query client — the single source of truth for ALL server state.
//
// Defaults are tuned for a mobile event app: data is fresh for a minute (cuts
// redundant refetches as users navigate), kept in cache for a day (instant back-
// navigation + offline restore), and retried only for genuinely transient
// failures. Auth (401) is handled by the HTTP client's refresh flow, so we never
// retry it here.

import { QueryClient } from '@tanstack/react-query';
import { ApiError, RETRYABLE_CODES, friendlyMessage } from '@/lib/http/errors';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

// Centralized retry policy. Transient/server errors back off and retry; client
// errors (bad request, auth, not-found) fail fast.
function shouldRetry(failureCount: number, error: unknown): boolean {
  if (failureCount >= 3) return false;
  if (error instanceof ApiError) {
    // A cancelled request is a deliberate caller decision (screen unmount, a
    // superseded search), never a transient failure. It carries status 0, so it
    // must be excluded BEFORE the `status === 0` transport check below —
    // otherwise every cancellation was retried 3x with backoff.
    if (error.code === 'CANCELLED') return false;
    if ([400, 401, 403, 404, 409, 422].includes(error.status)) return false;
    return RETRYABLE_CODES.has(error.code) || error.status >= 500 || error.status === 0;
  }
  // Unknown (non-API) errors: one cautious retry.
  return failureCount < 1;
}

// Exponential backoff capped at 30s.
function retryDelay(attempt: number): number {
  return Math.min(1000 * 2 ** attempt, 30_000);
}

export function createAppQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: MINUTE,
        gcTime: 24 * HOUR,
        retry: shouldRetry,
        retryDelay,
        // RN has no window focus; reconnect refetch is handled by online manager.
        refetchOnWindowFocus: false,
        refetchOnReconnect: true,
        // offlineFirst: serve cached data immediately, fetch when a connection is
        // available — pairs with the persisted cache for offline support.
        networkMode: 'offlineFirst',
      },
      mutations: {
        retry: 0,
        networkMode: 'offlineFirst',
      },
    },
  });
}

// Single app-wide instance.
export const queryClient = createAppQueryClient();

// Re-exported so callers have one import for user-facing error copy.
export { friendlyMessage };
