// Centralized HTTP client for the Revelis backend.
//
// Responsibilities:
//  - Build URLs against ENV.API_URL and serialize query params.
//  - Attach Authorization (Bearer access token), x-tenant-slug, x-request-id.
//  - Unwrap the standard envelope `{ success, data, error, meta }` and return
//    `data`; throw a normalized ApiError on failure.
//  - Enforce per-request timeouts and honor caller-provided AbortSignals.
//  - Transparently refresh the access token once on 401 (single-flight), then
//    retry the original request. If refresh fails, clear the session and notify
//    the registered unauthorized handler.

import ENV from '@/config/env';
import { ApiError, mapStatusToCode } from './errors';
import {
  getAccessToken,
  getRefreshToken,
  setTokens,
  clearSession,
} from './tokens';

// Request/response tracing. Kept for diagnosing network issues (this is how the
// cellular-TLS problem was tracked down) but confined to dev builds — in a
// release build these compile out, so a screen-shared terminal never exposes
// the API host, auth flow or payment payloads.
const debugLog = (...args: unknown[]): void => {
  if (__DEV__) console.log(...args);
};

// Prints once at module load so it shows up even if the very first request fails.
debugLog('[HTTP] API base URL:', ENV.API_URL, '| APP_ENV:', ENV.APP_ENV);

type QueryValue = string | number | boolean | undefined | null;
export type Query = Record<string, QueryValue>;

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  query?: Query;
  /** Attach the Bearer access token. Default: true. */
  auth?: boolean;
  /** Attach the x-tenant-slug header (when ENV.TENANT_SLUG is set). Default: false. */
  tenant?: boolean;
  /** Caller cancellation signal (e.g. on screen unmount / new search). */
  signal?: AbortSignal;
  /** Per-request timeout. Default: 20s. */
  timeoutMs?: number;
  /**
   * How many extra attempts to make when the request fails at the transport
   * layer (connection/TLS never completes — the classic instant "Network
   * request failed" on flaky mobile links). Default: 2 (up to 3 attempts).
   *
   * Note this is a ceiling, not a guarantee: GETs use it freely, but a non-GET
   * is only ever replayed when `idempotencyKey` is set (see the replay rule in
   * the retry loop below).
   */
  retries?: number;
  /**
   * Sent as the `Idempotency-Key` header, and the opt-in that allows a non-GET
   * to be replayed after a transport failure. Set this on any write the backend
   * can safely dedupe; without it, writes fail fast rather than risk a
   * duplicate charge/booking.
   */
  idempotencyKey?: string;
  /** Internal: guards against infinite refresh→retry loops. */
  _retry?: boolean;
}

// Called when a request is rejected as unauthorized and cannot be refreshed.
// Registered by the auth store so the UI can drop the session and route home.
let unauthorizedHandler: (() => void) | null = null;
export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

function generateRequestId(): string {
  return `req_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Backoff before the Nth retry (attempt 2 waits ~400ms, attempt 3 ~1000ms).
// A little jitter avoids every queued request retrying in lockstep.
function retryBackoffMs(attempt: number): number {
  const base = attempt === 1 ? 400 : 1000;
  return base + Math.floor(Math.random() * 200);
}

function buildUrl(path: string, query?: Query): string {
  const base = ENV.API_URL.replace(/\/+$/, '');
  const url = `${base}${path.startsWith('/') ? path : `/${path}`}`;
  if (!query) return url;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) continue;
    params.append(key, String(value));
  }
  const qs = params.toString();
  return qs ? `${url}?${qs}` : url;
}

// Single-flight token refresh: concurrent 401s share one refresh attempt.
let refreshPromise: Promise<boolean> | null = null;

async function refreshAccessToken(): Promise<boolean> {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      const refreshToken = await getRefreshToken();
      if (!refreshToken) return false;
      try {
        const res = await fetch(buildUrl('/auth/refresh'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({ refreshToken }),
        });
        const json: any = await res.json().catch(() => null);
        if (!res.ok || !json?.success) return false;
        // Login returns tokens at data.tokens; some flows nest at data.data.tokens.
        const data = json.data ?? {};
        const tokens = data.tokens ?? data.data?.tokens;
        if (!tokens?.accessToken || !tokens?.refreshToken) return false;
        await setTokens({
          accessToken: tokens.accessToken,
          refreshToken: tokens.refreshToken,
        });
        return true;
      } catch {
        return false;
      }
    })();
    // Reset the gate once settled so future 401s can refresh again.
    void refreshPromise.then(
      () => {
        refreshPromise = null;
      },
      () => {
        refreshPromise = null;
      },
    );
  }
  return refreshPromise;
}

async function requestCore(
  path: string,
  options: RequestOptions = {},
): Promise<{ data: any; meta: any }> {
  const {
    method = 'GET',
    body,
    query,
    auth = true,
    tenant = false,
    signal,
    timeoutMs = 20000,
    retries = 2,
    idempotencyKey,
  } = options;

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (auth) {
    const token = await getAccessToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  if (tenant && ENV.TENANT_SLUG) headers['x-tenant-slug'] = ENV.TENANT_SLUG;
  if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;
  headers['x-request-id'] = generateRequestId();

  const fullUrl = buildUrl(path, query);
  debugLog(`[HTTP] -> ${method} ${fullUrl}`);

  // Retry loop for transport-level failures only. Each attempt gets its own
  // AbortController + timeout so a prior attempt's timeout never leaks into the
  // next one. We break out the instant we get a Response (even a non-2xx one —
  // that's a real server answer and is handled below).
  const maxAttempts = 1 + Math.max(0, retries);
  let res: Response | undefined;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    const onExternalAbort = () => controller.abort();
    if (signal) {
      if (signal.aborted) controller.abort();
      else signal.addEventListener('abort', onExternalAbort, { once: true });
    }

    try {
      res = await fetch(fullUrl, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });
      clearTimeout(timeout);
      signal?.removeEventListener('abort', onExternalAbort);
      break;
    } catch (err) {
      clearTimeout(timeout);
      signal?.removeEventListener('abort', onExternalAbort);

      const externallyAborted = signal?.aborted === true;
      // Our own timeout fired (not a caller cancellation).
      const timedOut = controller.signal.aborted && !externallyAborted;
      // fetch threw without any abort → connection/TLS never completed. The
      // request never reached the server, so it is always safe to replay.
      const transportFailed = !controller.signal.aborted;

      // TEMP DEBUG LOGGING — remove once the network-error issue is confirmed fixed.
      debugLog('[HTTP] fetch threw for', fullUrl, {
        attempt,
        maxAttempts,
        externallyAborted,
        timedOut,
        transportFailed,
        errorName: (err as any)?.name,
        errorMessage: (err as any)?.message,
      });

      // Caller cancelled (screen unmount / superseded request): stop now.
      if (externallyAborted) {
        throw new ApiError({ code: 'CANCELLED', message: 'Request was cancelled', status: 0 });
      }

      // Only replay a request we can prove is safe to replay.
      //
      // The old rule replayed transport failures for ANY method, on the premise
      // that "the connection never completed, so the server never saw it". That
      // premise is wrong in one important case: fetch also throws when the
      // connection drops *after* the request bytes are on the wire but before
      // the response is read. For POST /consumer/checkout or /payments/verify
      // that means a silent double-charge.
      //
      // So: GETs replay freely (idempotent by definition). A write replays only
      // when the caller supplied an Idempotency-Key, which is the explicit
      // signal that the backend can dedupe the replay.
      const safeToReplay = method === 'GET' || idempotencyKey !== undefined;
      const retryable = safeToReplay && (transportFailed || (timedOut && method === 'GET'));
      if (retryable && attempt < maxAttempts) {
        const wait = retryBackoffMs(attempt);
        debugLog(`[HTTP] retrying ${method} ${fullUrl} in ${wait}ms (attempt ${attempt + 1}/${maxAttempts})`);
        await delay(wait);
        continue;
      }

      if (timedOut) {
        throw new ApiError({ code: 'TIMEOUT', message: 'Request timed out', status: 0 });
      }
      throw new ApiError({ code: 'NETWORK_ERROR', message: 'Network request failed', status: 0 });
    }
  }

  if (!res) {
    // Unreachable in practice (the loop either sets res or throws), but keeps
    // the type checker happy and fails safe.
    throw new ApiError({ code: 'NETWORK_ERROR', message: 'Network request failed', status: 0 });
  }

  let json: any = null;
  try {
    json = await res.json();
  } catch {
    json = null;
  }

  // Transparent refresh-and-retry on unauthorized (once).
  if (res.status === 401 && auth && !options._retry) {
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      return requestCore(path, { ...options, _retry: true });
    }
    await clearSession();
    unauthorizedHandler?.();
    throw new ApiError({
      code: 'UNAUTHORIZED',
      message: json?.error?.message ?? 'Your session has expired.',
      status: 401,
    });
  }

  if (!res.ok || !json || json.success === false) {
    const error = json?.error ?? {};
    // TEMP DEBUG LOGGING — remove once the network-error issue is confirmed fixed.
    debugLog(`[HTTP] <- ${method} ${fullUrl} failed`, {
      status: res.status,
      statusText: res.statusText,
      json,
      error,
    });
    throw new ApiError({
      code: error.code ?? mapStatusToCode(res.status),
      message: error.message ?? 'Request failed',
      details: error.details,
      status: res.status,
    });
  }

  // TEMP DEBUG LOGGING — remove once the network-error issue is confirmed fixed.
  debugLog(`[HTTP] <- ${method} ${fullUrl} ${res.status}`);

  return { data: json.data, meta: json.meta ?? null };
}

// Returns the unwrapped `data` payload (the common case).
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { data } = await requestCore(path, options);
  return data as T;
}

// Returns both `data` and the envelope `meta` (for paginated list endpoints).
export async function apiRequestWithMeta<T>(
  path: string,
  options: RequestOptions = {},
): Promise<{ data: T; meta: any }> {
  return requestCore(path, options) as Promise<{ data: T; meta: any }>;
}
