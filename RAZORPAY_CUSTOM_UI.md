# Razorpay Custom UI (Mobile) — Integration Notes

We do **not** use Razorpay's hosted checkout screen. The whole payment sheet
(method picker, UPI app list, card form) is our own React Native UI, and we hand
the final payload to the `react-native-customui` native SDK which opens the UPI
app / processes the card directly. This is why it needs a **dev/EAS build — it
does NOT work in Expo Go** (native module isn't bundled there).

If it "doesn't work", 90% of the time it's one of the gotchas at the bottom.

## Packages

App (`revelis-app/revelis-app/package.json`):
- `react-native-customui` `^2.2.9`  ← the Razorpay custom-UI native SDK
- `expo-build-properties` `~1.0.10`
- custom config plugin `./plugins/withAndroidQueries` (UPI app `<queries>`)

> `react-native-razorpay` is only listed in `expo.doctor.reactNativeDirectoryCheck.exclude` — it is **not** the SDK we call. Everything goes through `react-native-customui`.

Backend (`backend`): no SDK — we call the Razorpay REST API directly with
`fetch` (see `backend/src/lib/razorpay.ts`).

## Env / keys

App (`eas.json`, per profile):
- `EXPO_PUBLIC_RAZORPAY_KEY_ID` — `rzp_test_*` (dev/preview) / `rzp_live_*` (prod)

> Note: the real `key_id` used to open the SDK comes from the **backend order
> response** (`order.keyId`), not this env var. The env var is just a fallback.

Backend (`backend/src/config/env.ts`), driven by `RAZORPAY_MODE` (`test`|`production`):
- test:  `RAZORPAY_TEST_KEY_ID`, `RAZORPAY_SECRET_KEY`
- prod:  `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`
- always: `RAZORPAY_WEBHOOK_SECRET` (required in prod)

## Files

| File | Role |
|---|---|
| `revelis-app/.../lib/payments/payment.provider.ts` | `IPaymentProvider` + `PaymentParams` interface |
| `revelis-app/.../lib/payments/razorpay.provider.ts` | `RazorpayCustomProvider` — talks to the native SDK |
| `revelis-app/.../shims/react-native-customui.d.ts` | TS types for the SDK (`initRazorpay`, `getAppsWhichSupportUPI`, `open`) |
| `revelis-app/.../services/api/payment.api.ts` | backend order create + signature verify |
| `revelis-app/.../app/event/checkout.tsx` | our custom payment sheet UI + orchestration |
| `revelis-app/.../plugins/withAndroidQueries.js` | Android `<queries>` so UPI apps are discoverable |
| `backend/src/lib/razorpay.ts` | `RazorpayClient` (orders, capture, refund, webhook verify) |

## Flow

1. App → `POST /consumer/checkout` → creates booking + Razorpay order, returns
   `{ orderId, amount, currency, keyId, notes.reservation* }`.
2. App builds a **flat** payload and calls the SDK (see gotchas).
   - UPI intent: `upi_app_package_name` + `_[flow]: 'intent'` — the **only** UPI
     path. There is no collect/`vpa` flow: we never ask for a UPI ID.
   - card: `card[number]`, `card[name]`, `card[expiry_month]`, `card[expiry_year]`, `card[cvv]`
   - netbanking: `bank` · wallet: `wallet`
3. `RazorpayCheckout.open(payload)` → returns
   `{ razorpay_order_id, razorpay_payment_id, razorpay_signature }`.
4. App → `POST /consumer/payments/verify` (signature + reservation handle) →
   backend HMAC-verifies and confirms the booking.

UPI app list comes from `RazorpayCheckout.getAppsWhichSupportUPI(callback)`.
**The SDK uses a Node-style callback, NOT a Promise.** The provider wraps it in
a `new Promise` so the rest of the codebase can `await` it cleanly — see
`razorpay.provider.ts`. Never call `getAppsWhichSupportUPI` directly without
the callback wrapper.

## Android build config

- `app.json` → `plugins`: `./plugins/withAndroidQueries` registers UPI package
  names (GPay, PhonePe, Paytm, BHIM, Amazon Pay) in `<queries>`. Without this,
  Android 11+ can't see installed UPI apps and intent flow silently fails.
- `expo-build-properties` → `android.usesCleartextTraffic: true`.
- `app.json` → `android.googleServicesFile: "./google-services.json"` — required
  for push notifications in standalone APK/AAB builds. Download from Firebase
  Console (package `com.speedaiapps.revelisapp`) and place at
  `revelis-app/revelis-app/google-services.json` before running `eas build`.

## APK Build Checklist (run before every `eas build`)

1. **`google-services.json` present** — `revelis-app/revelis-app/google-services.json`
   must exist. Download from Firebase Console → Project Settings → Android app
   (`com.speedaiapps.revelisapp`). Without it the build fails or push
   notifications are silently broken.

2. **Real Razorpay keys in backend** — The backend Railway env vars must have
   real (non-placeholder) values for `RAZORPAY_TEST_KEY_ID` + `RAZORPAY_SECRET_KEY`
   (test mode) or `RAZORPAY_KEY_ID` + `RAZORPAY_KEY_SECRET` (production). The
   `keyId` in the checkout response comes from the backend, not the app.

3. **`eas.json` env vars** — Replace placeholder values before building:
   - `EXPO_PUBLIC_API_URL` → Cloudflare proxy URL (already set correctly)
   - `EXPO_PUBLIC_RAZORPAY_KEY_ID` → real `rzp_test_*` or `rzp_live_*` key
     (used only as a fallback; the backend order response is the real source)

4. **No committed `android/` directory** — The project uses managed workflow.
   If an `android/` folder exists, EAS uses it directly and the
   `withAndroidQueries` plugin does NOT run. Either delete `android/` and let
   EAS prebuild it, or manually keep `android/app/src/main/AndroidManifest.xml`
   in sync with `plugins/withAndroidQueries.js`.

5. **Build profile** — Use `preview` for a direct-install APK:
   ```bash
   cd revelis-app/revelis-app
   eas build --platform android --profile preview
   ```
   Use `production` for a Play Store AAB.

## Gotchas (the stuff that actually breaks it)

- **Expo Go won't work.** Native module `NativeModules.RazorpayCustomui` is only
  present in a dev-client / EAS build.
- **`getAppsWhichSupportUPI` is a callback, not a Promise.** The SDK v2.x does
  NOT return a Promise from this method. The provider wraps it:
  `new Promise(resolve => RazorpayCheckout.getAppsWhichSupportUPI(resolve))`.
  Calling it without the callback wrapper returns `undefined` and the UPI app
  list is always empty in the APK.
- **Do NOT `await initRazorpay()`.** The SDK returns a Promise that never
  resolves → the whole checkout hangs. Call it fire-and-forget. `open()`
  self-initializes from `key_id` anyway, so `initialize()` is effectively a no-op
  we intentionally don't block on.
- **Payload is FLAT.** `email` and `contact` go at the **top level**, not under
  `prefill` (that's a hosted-checkout-only concept). Both are mandatory — a
  missing `contact` fails server-side validation before the app even opens.
- **Card keys are bracket-strings** (`card[number]`, …), not a nested object.
- **UPI intent needs `_[flow]: 'intent'`** alongside `upi_app_package_name`.
- **Cancellation = code `5`** (user back-press). Handle it as "cancelled", not
  a failure.
- **Missing UPI apps?** `android/` is committed, so EAS uses it directly and the
  `withAndroidQueries` **plugin does not run** — edit
  `android/app/src/main/AndroidManifest.xml` too (keep the two in sync; the
  plugin only matters on a fresh `prebuild --clean`). The `<intent>` query on
  `upi://pay` is what makes non-listed apps (Slice, CRED, …) discoverable.
- **UPI app icons are NOT bundled assets.** They come from the device: the SDK
  returns `iconBase64` (the installed app's own launcher icon) plus `appLogo`
  (Razorpay CDN) per app — see `razorpay.provider.ts`. Never hand-draw a brand
  mark; an approximation on a payment screen reads as a phishing app.
- **The card form is a drawer** (`components/payments/CardDetailsSheet.tsx`), not
  an inline block. It holds no state and no payment logic — it calls the same
  `handlePay` as the main CTA.
- **`google-services.json` missing** → APK build may succeed but push
  notifications won't work, and some builds fail outright. Always place the file
  at `revelis-app/revelis-app/google-services.json` before building.
