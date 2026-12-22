export type AppEnv = 'development' | 'staging' | 'production';

const ENV = {
  // Revelis backend root mount (no version prefix). Override per-env via
  // EXPO_PUBLIC_API_URL. Default is the Cloudflare Worker edge proxy
  // (backend/cloudflare-proxy) which fronts the Railway backend so phones on
  // cellular get a lean, reliable TLS handshake instead of "Network request
  // failed" against Railway's raw *.up.railway.app edge.
  // The proxy is deployed at: https://revelis-api-proxy.thisissatyajit05.workers.dev
  API_URL: process.env.EXPO_PUBLIC_API_URL ?? 'https://revelis-api-proxy.thisissatyajit05.workers.dev',
  SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL ?? 'https://placeholder.supabase.co',
  SUPABASE_ANON_KEY: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? 'placeholder-anon-key',
  // Tenant slug for tenant-scoped endpoints (x-tenant-slug). Optional for the
  // consumer surface; required by organizer/staff-scoped calls.
  TENANT_SLUG: process.env.EXPO_PUBLIC_TENANT_SLUG ?? '',
  // Mock mode is permanently OFF: the consumer app always talks to the real
  // Revelis backend, so only events published/approved from the dashboard are
  // ever shown — never in-app mock events. (Previously this was env-driven and
  // could silently fall back to mock when EXPO_PUBLIC_IS_MOCK wasn't picked up,
  // which is what surfaced fake events in the feed.)
  IS_MOCK: false,
  APP_ENV: (process.env.EXPO_PUBLIC_APP_ENV ?? 'development') as AppEnv,
  TRACKING_ENABLED: process.env.EXPO_PUBLIC_TRACKING_ENABLED === 'true',
  /** Bypass code for dev/testing OTP flow - only available in non-production */
  OTP_BYPASS: (process.env.EXPO_PUBLIC_APP_ENV ?? 'development') !== 'production' ? '123456' : '',
} as const;

export default ENV;
