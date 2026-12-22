# Revelis API edge proxy (Cloudflare Worker)

Fixes the "Network request failed" issue where phones on cellular can't complete
a TLS handshake to Railway's raw `*.up.railway.app` edge. This Worker fronts the
backend with Cloudflare's edge (lean cert chain, robust mobile handling); the
phone talks to Cloudflare, Cloudflare talks to Railway.

No custom domain required — it publishes to a free `*.workers.dev` URL.

## One-time deploy

From this folder (`backend/cloudflare-proxy`):

```bash
npx wrangler login      # opens a browser; sign in / create a free Cloudflare account
npx wrangler deploy     # prints your public URL
```

The deploy prints something like:

```
Uploaded revelis-api-proxy
Published revelis-api-proxy
  https://revelis-api-proxy.<your-subdomain>.workers.dev
```

Copy that URL — that becomes the app's new `EXPO_PUBLIC_API_URL`.

## Point the app at the proxy

Replace `https://revelis-backend-production.up.railway.app` with the workers.dev
URL in:

- `revelis-app/revelis-app/.env`               (dev / Expo Go)
- `revelis-app/revelis-app/eas.json`           (all three build profiles)
- `revelis-app/revelis-app/src/config/env.ts`  (the hardcoded fallback default)

Then reload Expo Go (dev) or rebuild the APK (installed builds).

## Verify

```bash
curl https://revelis-api-proxy.<your-subdomain>.workers.dev/health
```

Should return the same JSON as the Railway `/health` endpoint.
