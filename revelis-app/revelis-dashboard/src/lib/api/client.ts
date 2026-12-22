// Centralized HTTP client for the Revelis backend (browser).
//
// Responsibilities:
//  - Build URLs against API_ENV.API_URL and serialize query params.
//  - Attach Authorization (Bearer), x-tenant-slug, x-request-id.
//  - Unwrap the standard envelope `{ success, data, error, meta }` and return
//    `data`; throw a normalized ApiError on failure.
//  - Enforce per-request timeouts and honor caller-provided AbortSignals.
//  - Transparently refresh the access token once on 401 (single-flight), then
//    retry the original request. If refresh fails, clear the session and notify
//    the registered unauthorized handler.
//
// Token/session access is indirected through the session bridge to avoid an
// import cycle with the Zustand auth store.

import { ENDPOINTS } from "./endpoints";
import { API_ENV } from "./env";
import { ApiError, mapStatusToCode } from "./errors";
import { sessionBridge, type SessionTokens } from "./session";

type QueryValue = string | number | boolean | undefined | null;
export type Query = Record<string, QueryValue>;

export interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  query?: Query;
  /** Attach the Bearer access token. Default: true. */
  auth?: boolean;
  /** Override the bearer token for this request (used mid-login, before the
   *  session is committed to the store). Takes precedence over the bridge. */
  token?: string;
  /** Attach `x-tenant-slug` from the active workspace. Default: false. */
  tenant?: boolean;
  /** Caller cancellation signal. */
  signal?: AbortSignal;
  /** Per-request timeout. Default: API_ENV.REQUEST_TIMEOUT_MS. */
  timeoutMs?: number;
  /** Some endpoints (e.g. /media/*) return the payload raw, not wrapped in
   *  { success, data }. Set raw to get the parsed body as-is. */
  raw?: boolean;
  /** Internal: guards against infinite refresh→retry loops. */
  _retry?: boolean;
}

function generateRequestId(): string {
  return `req_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

function buildUrl(path: string, query?: Query): string {
  const url = `${API_ENV.API_URL}${path.startsWith("/") ? path : `/${path}`}`;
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
      const tokens = sessionBridge.getTokens();
      if (!tokens?.refreshToken) return false;
      try {
        const res = await fetch(buildUrl(ENDPOINTS.auth.refresh), {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            "ngrok-skip-browser-warning": "true",
          },
          body: JSON.stringify({ refreshToken: tokens.refreshToken }),
        });
        const json = await res.json().catch(() => null);
        if (!res.ok || !json?.success) return false;
        const next = json.data?.tokens as SessionTokens | undefined;
        if (!next?.accessToken || !next?.refreshToken) return false;
        sessionBridge.onTokensRefreshed({
          accessToken: next.accessToken,
          refreshToken: next.refreshToken,
        });
        return true;
      } catch {
        return false;
      }
    })();
    void refreshPromise.finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

async function requestCore(path: string, options: RequestOptions = {}): Promise<{ data: unknown; meta: unknown }> {
  const {
    method = "GET",
    body,
    query,
    auth = true,
    token,
    tenant = false,
    signal,
    timeoutMs = API_ENV.REQUEST_TIMEOUT_MS,
  } = options;

  const headers: Record<string, string> = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  // Skips ngrok's HTML browser-warning interstitial in dev (harmless otherwise).
  headers["ngrok-skip-browser-warning"] = "true";

  if (auth) {
    const bearer = token ?? sessionBridge.getTokens()?.accessToken;
    if (bearer) headers.Authorization = `Bearer ${bearer}`;
  }
  if (tenant) {
    const slug = sessionBridge.getTenantSlug();
    if (slug) headers["x-tenant-slug"] = slug;
  }
  headers["x-request-id"] = generateRequestId();

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener("abort", () => controller.abort(), { once: true });
  }

  let res: Response;
  try {
    res = await fetch(buildUrl(path, query), {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } catch {
    clearTimeout(timeout);
    if (controller.signal.aborted) {
      throw new ApiError({ code: "TIMEOUT", message: "Request timed out", status: 0 });
    }
    throw new ApiError({ code: "NETWORK_ERROR", message: "Network request failed", status: 0 });
  }
  clearTimeout(timeout);

  let json: { success?: boolean; data?: unknown; error?: { code?: string; message?: string; details?: unknown }; meta?: unknown } | null = null;
  try {
    json = await res.json();
  } catch {
    json = null;
  }

  // Transparent refresh-and-retry on unauthorized (once).
  if (res.status === 401 && auth && !token && !options._retry) {
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      return requestCore(path, { ...options, _retry: true });
    }
    sessionBridge.onUnauthorized();
    throw new ApiError({
      code: "UNAUTHORIZED",
      message: json?.error?.message ?? "Your session has expired.",
      status: 401,
    });
  }

  if (!res.ok || !json || json.success === false) {
    const error = json?.error ?? {};
    throw new ApiError({
      code: error.code ?? mapStatusToCode(res.status),
      message: error.message ?? "Request failed",
      details: error.details,
      status: res.status,
    });
  }

  // Most endpoints wrap in { success, data, meta }; some (media) return raw.
  return { data: options.raw ? json : json.data, meta: json.meta ?? null };
}

/** Returns the unwrapped `data` payload (the common case). */
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { data } = await requestCore(path, options);
  return data as T;
}

/** Returns both `data` and the envelope `meta` (for paginated list endpoints). */
export async function apiRequestWithMeta<T>(
  path: string,
  options: RequestOptions = {},
): Promise<{ data: T; meta: unknown }> {
  return requestCore(path, options) as Promise<{ data: T; meta: unknown }>;
}
