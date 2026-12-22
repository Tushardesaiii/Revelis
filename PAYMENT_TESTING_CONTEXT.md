 # Revelis — Payment System Testing & Integration Context

**Date:** 2026-06-24
**Scope:** End-to-end consumer payment flow (Expo Go ↔ Hono backend ↔ Razorpay) plus post-payment ticket, SMS, and email confirmation.
**App:** `revelis-app/revelis-app` (Expo / React Native) · **Backend:** `backend` (Hono / Drizzle / Neon Postgres / Upstash Redis / Razorpay / Twilio / Brevo)

> Companion to `INTEGRATION_MAPPING_REPORT.md`. That report covers the mock→API integration; this file covers making the **live payment journey** actually work, the bugs found, and how to run/test it.

---

## 1. Goal

Pay from a real phone in **Expo Go**, have the payment appear in the **Razorpay dashboard**, then:
- land directly on the **real issued ticket** (scannable QR),
- receive an **SMS** with payment + ticket details,
- receive a **formatted email** confirmation,
- and make the flow **fast**.

---

## 2. Environment & running services

| Piece | Value |
|---|---|
| Backend | `http://localhost:3000` (`cd backend && npm run dev` — `tsx watch`) |
| Database | **Neon** Postgres (cloud, ap-southeast-1) — no local DB needed |
| Redis | **Upstash** (cloud) — no local Redis needed |
| Phone → backend | **ngrok** static domain `https://retriever-aeration-mutilator.ngrok-free.dev` → `:3000` |
| Razorpay | **test mode**, real API. `RAZORPAY_TEST_KEY_ID=rzp_test_T2cISmpuJzpb0Y`, `RAZORPAY_SECRET_KEY` set, `RAZORPAY_MODE=test` |
| App env (`revelis-app/revelis-app/.env`) | `EXPO_PUBLIC_IS_MOCK=false`, `EXPO_PUBLIC_API_URL=<ngrok url>` |

**Run order for a test session**
1. `cd backend && npm run dev` (one instance only — see §6).
2. `ngrok http --url=retriever-aeration-mutilator.ngrok-free.dev 3000`
3. `cd revelis-app/revelis-app && npx expo start` → scan QR in Expo Go.
4. Apply migrations once if needed: `cd backend && npm run db:migrate`.

LAN alternative (faster, same Wi‑Fi): set `EXPO_PUBLIC_API_URL=http://10.221.132.146:3000` + a Windows firewall allow-rule for TCP 3000.

---

## 3. Test data

- **Event:** `Royal Navratri 2026` — slug `royal-navratri-2026-3dqw7`, id `82f8f3e6-4c76-4ccd-8898-45e21dd19298`.
- **Couple Garba Pass** (id `5cba3ec4-f95b-4bf4-bdda-158a1afe338d`) — bookable (296 available).
- **VIP Garba Pass** (id `b697361c-...`) — sold out (0 available); now shows "Sold Out".

**Login (test):** Twilio mocks numbers starting `555`/`+1555` in dev and accepts code `123456`/`000000` (no SMS). The app's login UI hardcodes `+91`, so from the app use your **real +91 phone** (real OTP) — the user already has working OTP login.

**Razorpay test payment (India):** use **UPI** → VPA `success@razorpay` (instant success, no OTP, no "international card" block). `failure@razorpay` to test failure. Generic test card `4111…` is flagged international by Razorpay India test mode — avoid it.

---

## 4. The payment journey (live, `IS_MOCK=false`)

```
pass-select → checkout → POST /consumer/checkout  (booking + Razorpay order, 1 round trip)
            → Razorpay WebView sheet (Expo Go compatible)
            → user pays (UPI success@razorpay)
            → POST /consumer/payments/verify  (HMAC + reservation tokens + email)
            → backend confirms, issues tickets, fires SMS + email (fire-and-forget)
            → app fetches the real issued ticket → /confirmation shows real QR
```

Key backend endpoints (consumer surface = auth, **no tenant**; tenant resolved server-side):
- `POST /consumer/checkout` — **new**, combined booking + order.
- `POST /consumer/payments/create-order` — order only (still present).
- `POST /consumer/payments/verify` — HMAC verify + `confirmPaymentAndOrder`; accepts optional `email`; fires confirmation SMS/email.
- `GET /consumer/tickets?bookingId=` — issued tickets (ticketNumber, qrCodeToken).

---

## 5. Bugs found & fixed (chronological)

1. **Expo Go can't run `react-native-razorpay` (native).**
   → Replaced with a **WebView Razorpay checkout** (`src/components/payments/RazorpayWebView.tsx`) using Razorpay's hosted `checkout.js`. Works in Expo Go and dev/prod. Added `react-native-webview`.

2. **Payment verify always failed → "internal server error".**
   `confirmPaymentAndOrder` requires the inventory **reservation token(s)**; the app dropped them. They're in the create-order response under `notes.reservationIds/reservationTokens`.
   → App now captures and forwards them to `verify` (`payment.api.ts`, `checkout.tsx`).

3. **"International cards not supported" + bad UX + extra OTP.**
   → Checkout now opens on the method the user picked, **defaults to UPI** (instant in India test mode, no OTP, no international block), prefilled; branded WebView sheet (gradient header, event image, "Paying ₹…" pill, themed). `RazorpayWebView.tsx` + `checkout.tsx`.

4. **Sold-out pass → raw 500 ("internal server error").**
   Two parts: app let you select a sold-out pass; backend's DB-error mapper read `error.code` but **Drizzle wraps the Postgres error in `error.cause`**, so the inventory-balance constraint (23514) fell through to a generic 500.
   → `error.middleware.ts`: walk the `cause` chain; map inventory constraint to a clean **409**. → `pass-select.tsx`: disable/grey sold-out passes ("Sold Out"), cap quantity at availability, show "Only N left".

5. **Backend "crashed" (EADDRINUSE).**
   Multiple stacked `npm run dev` / `tsx watch` instances fought over port 3000. → Killed all, run a single instance. See §6.

6. **Tickets were never issued.**
   `reconcileIssuedTicketsForBookingOrder` only issued when order status was `confirmed`, but `confirmPaymentAndOrder` sets it to **`paid`** right before issuing.
   → `issued-tickets/service.ts`: issue for `confirmed | paid | completed`.

7. **Confirmation email stuck `pending` / never delivered.**
   Outbox is drained by **QStash**, which can't reach `localhost`; and `AUTH_BYPASS_EMAIL_VERIFICATION=true` makes the Brevo dispatcher *simulate* sends; and `EMAIL_FROM_ADDRESS` defaulted to an unverified `no-reply@example.com`.
   → Confirmation email now sends **directly via Brevo** (`sendBrevoEmail`, immediate, ungated). → `.env` `EMAIL_FROM_ADDRESS=tushar@speedmvps.com` (verified sender).

8. **Slow flow.**
   → Combined `POST /consumer/checkout` collapses booking + order into one round trip. LAN option documented for the network hop.

---

## 6. ⚠️ Operational notes

- **Run ONE backend.** `tsx watch` auto-restarts on save; on Windows the restart can briefly race the old process for port 3000 → `EADDRINUSE`. If you see it, only one instance should own `:3000`. Don't start a second `npm run dev` while one is running (that was the "crash").
- **Editing `.env` needs a full restart** (env is read at process start; `tsx watch` only reloads `src/`).
- ngrok free URL changes if the tunnel restarts without the reserved `--url`; update the app `.env` if so. The app's HTTP client already sends `ngrok-skip-browser-warning`.
- The R2 circuit-breaker warning and the `/health` `razorpay: not configured` line are **unrelated/false alarms** (health checks unused *production* Razorpay vars; `createOrder` uses the test keys, which work).

---

## 7. Files changed

**Backend**
- `src/components/...` — n/a (app).
- `src/middlewares/error.middleware.ts` — DB-error mapper walks `cause`; inventory constraint → 409.
- `src/modules/issued-tickets/service.ts` — issue tickets for `confirmed|paid|completed`.
- `src/modules/consumer/confirmation-notify.ts` — **new**: SMS (Twilio) + formatted email (Brevo direct).
- `src/modules/consumer/routes.ts` — `POST /consumer/checkout`; verify fires confirmation.
- `src/modules/consumer/service.ts` — `createConsumerCheckout`.
- `src/modules/payments/schemas.ts` — `verifyPaymentSchema` accepts optional `email`.
- `.env` — `EMAIL_FROM_ADDRESS=tushar@speedmvps.com`.

**App** (`revelis-app/revelis-app/src`)
- `components/payments/RazorpayWebView.tsx` — **new**: WebView Razorpay checkout (Expo Go).
- `services/api/payment.api.ts` — `checkout()`, reservation tokens, `verify(sig, reservation, email)`.
- `app/event/checkout.tsx` — combined checkout, email field, reservation handling, real-ticket fetch, branded sheet wiring.
- `app/event/pass-select.tsx` — sold-out handling + availability caps.
- `app/confirmation.tsx` — renders the real issued-ticket QR.
- `package.json` — `react-native-webview`.

Both `tsc --noEmit` clean (app 0 errors; backend baseline unchanged).

---

## 8. Verified working (headless, mirrors the app's calls)

- `POST /consumer/checkout` → `201` with booking + order (incl. reservation tokens, keyId, amount).
- `POST /consumer/payments/verify` (HMAC + reservation tokens + email) → `200 verified`.
- Tickets issued (e.g. `COUPLE-2026-000006`, real `qrCodeToken`).
- Sold-out pass booking → clean `409` (not 500).
- SMS dispatched; **email sent via Brevo with a real `messageId`** (test sent to `kartun009@gmail.com`).
- A real Razorpay test order is created in the dashboard on create-order (e.g. `order_T5Xp…`).

---

## 9. Still open / optional

- **Switch to LAN** (`10.221.132.146:3000`) + firewall rule for the biggest speed win on same Wi‑Fi.
- Inventory counters on the load-test event are drifted (the reservation pre-check is looser than true stock); the DB constraint + 409 mapping is the safety net, and the app gates on correct public availability. Tightening the pre-check itself is a follow-up.
- Production email can use the QStash outbox once `EMAIL_PUBLIC_URL` is a real public domain; in dev the direct Brevo send is used.
- `react-native-razorpay` dependency can be removed (WebView path replaces it).
