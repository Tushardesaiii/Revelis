# Known issue: OTP / API calls fail on cellular ("Network request failed")

**Status:** Client-side resilience fix applied 2026-07-14 (auto retry-with-backoff
on transport failures — see "Fix applied" below). Full infra fix (edge/CDN in
front of Railway) still recommended for a permanent solution.

## Fix applied (2026-07-14)
`revelis-app/revelis-app/src/lib/http/client.ts` now retries failed requests at
the transport layer. An instant "Network request failed" means the connection /
TLS handshake never completed and the request never reached the server, so it is
always safe to replay. Behaviour:
- **Transport failures** (fetch throws with no abort): retried for any method,
  up to 3 total attempts, backoff ~400ms then ~1000ms (+jitter).
- **Our own timeouts** (20s): retried only for idempotent `GET` (replaying a
  POST that may have been processed server-side is unsafe).
- **Caller cancellation** (screen unmount / superseded request): not retried;
  now surfaces as a benign `CANCELLED` error instead of `TIMEOUT`.
- Each attempt uses a fresh `AbortController`+timeout so a prior timeout can't
  leak into the next attempt.
- Per-request override: `apiRequest(path, { retries: N })`.

This makes flaky-mobile TLS fragmentation (the intermittent case) usually
succeed on a retry. It does NOT help a network path that hard-fails every time —
for that, the edge/CDN fix below is still needed.

## Symptom
Sending OTP (and likely other API calls) from the app fails instantly with a
generic network error — both in the standalone EAS-built APK and in Expo Go.
Client-side it shows as:

```
[HTTP] fetch threw for https://revelis-backend-production.up.railway.app/auth/send-otp
{"errorName": "TypeError", "errorMessage": "Network request failed"}
```

This is a raw transport-level failure (connection never completes), not a
backend error response.

## What was ruled out
Confirmed working correctly via direct testing on 2026-07-13:
- `EXPO_PUBLIC_API_URL` is correctly baked into both the EAS build and Expo Go
  (`https://revelis-backend-production.up.railway.app`) — verified by
  extracting the built APK and grepping the Hermes bundle.
- `AndroidManifest.xml` in the built APK has `INTERNET` + `ACCESS_NETWORK_STATE`
  permissions and no restrictive `networkSecurityConfig`.
- Backend is healthy and fast: `/health`, `/public/events`, `/public/config`
  all respond in 1-2s from a normal connection.
- `POST /auth/send-otp` with a real E.164-formatted number completed a full
  round trip to **Twilio Verify** and returned `200 OK` in ~4.3s — Twilio is
  not blocked or misconfigured on the deployed (production) backend.
- Not a CORS issue (native app, not a browser — CORS doesn't apply).
- Not a Windows-firewall/LAN issue on the dev machine — that was a *separate*,
  already-fixed problem (see "Related fixes already applied" below).
- Not a VPN / custom DNS / ad-blocker on the test phone (user confirmed none
  active).
- No IPv6 `AAAA` record for the Railway host, so it's not an IPv6-vs-IPv4
  fallback problem.

## What the evidence points to
Reproduced the same failure across three devices sharing **one** phone's
cellular uplink (as a mobile hotspot):

| Device | Path | Result |
|---|---|---|
| Laptop | USB/Wi-Fi tethered to the hotspot phone | `/health` opens fast |
| Second phone | Wi-Fi to the same hotspot | Very slow, times out / fails to load |
| Test phone | Own mobile data directly | Fails immediately |

Same underlying cellular backbone, but laptop succeeds while phones don't —
points at a **TLS handshake fragmentation issue over the cellular path**,
not the app or backend. Railway's edge serves a chain of **4 certificates
(~3.6KB of PEM)** during the TLS handshake — a relatively large handshake
response that has to span multiple TCP segments. Cellular links (especially
through an extra hotspot hop) often have smaller/flakier MTU handling than a
laptop's network stack; laptops tend to recover from this, Android's network
stack + a short app-level timeout often doesn't, causing exactly this
"connects fine for simple/cached stuff, dies on the TLS handshake" pattern.

## Next steps (not yet done)
1. **Confirm on stable broadband Wi-Fi** (not a cellular hotspot) that OTP
   send works cleanly end-to-end, to fully confirm the cellular-path theory
   before investing in the fix below.
2. **Recommended real fix:** put the backend behind a CDN/edge with a proper
   custom domain — e.g. Cloudflare (free tier) in front of
   `revelis-backend-production.up.railway.app`. Cloudflare serves a much
   leaner cert chain and has far more robust handling of flaky mobile paths;
   this is standard practice for a production API serving a mobile app, and
   also gets rid of the `*.up.railway.app` subdomain in favor of a real
   branded domain.
   - Needs: a domain name, DNS access, and pointing it at Railway through
     Cloudflare (proxied, orange-cloud) instead of `EXPO_PUBLIC_API_URL`'s
     current raw Railway host.
   - Once done: update `EXPO_PUBLIC_API_URL` in `revelis-app/revelis-app/.env`
     and all three profiles in `revelis-app/revelis-app/eas.json`, then
     rebuild.

## Related fixes already applied this session (2026-07-13)
These were separate problems discovered while chasing this one — already
fixed, not part of the remaining work above:

- **`D:\Revelis\package.json`'s `local` script** used to launch backend +
  ngrok + Expo + dashboard together via `concurrently --kill-others`, still
  pointed at an old fixed ngrok tunnel domain. When ngrok failed, it killed
  the Expo dev server and dashboard along with it, making unrelated things
  look broken together. Fixed: removed ngrok and `--tunnel` from that script
  (the app now talks directly to the deployed Railway backend, no tunnel
  needed for local dev).
- **Dashboard wouldn't load / Turbopack misdetected the monorepo root** — a
  stray `package.json`/`package-lock.json` in this outer `D:\Revelis` folder
  confused Next.js's Turbopack root detection. Fixed in
  `revelis-app/revelis-dashboard/next.config.ts` (pins `turbopack.root`
  explicitly). **Currently uncommitted** — sitting in the working tree of the
  `revelis-app` git repo, not yet committed.
- **Windows Firewall was blocking inbound Node.js on the Public network
  profile**, so a phone on the same Wi-Fi as the dev machine couldn't reach
  the local Metro bundler. Worked around by running `expo start --tunnel`
  instead of fixing the firewall/network profile (user's choice).
- Confirmed a finished EAS cloud build already exists and is installable:
  profile `preview` (real `.apk`, not `.aab`), built from commit `0ce9a81`
  ("eas build changes"), download:
  `https://expo.dev/artifacts/eas/1EnBDxxrOaarWhOAFEpfx9wvlZst9oXa40bbVpJuC7s.apk`
  — this build is fine; the network issue above is unrelated to the build
  itself.
