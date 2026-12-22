// Runtime configuration for the dashboard's API layer.
//
// The console talks to the same Hono backend as the mobile apps. In dev that is
// reached through the ngrok tunnel documented in the repo RUNBOOK; override per
// environment via NEXT_PUBLIC_API_URL. All values must be NEXT_PUBLIC_* so they
// are inlined into the client bundle (the dashboard authenticates in-browser).

export const API_ENV = {
  /** Hono backend root mount (no version prefix), e.g. https://api.revelis.app */
  API_URL: (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000").replace(/\/+$/, ""),
  /** Default request timeout (ms). */
  REQUEST_TIMEOUT_MS: 20_000,
} as const;
