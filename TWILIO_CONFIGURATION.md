# Twilio Configuration Guide — Revelis Backend

> **This is the single source of truth for Twilio in this project.**
> After reading this document you will know everything needed to set up, verify, and maintain Twilio for OTP authentication and SMS notifications — including how existing user numbers, new user numbers, and number changes are all handled. No other document is required.

---

## Table of Contents

1. [What Twilio Does in This Project](#1-what-twilio-does-in-this-project)
2. [Twilio Products Used](#2-twilio-products-used)
3. [Twilio Dashboard — Step-by-Step Setup](#3-twilio-dashboard--step-by-step-setup)
4. [Environment Variables](#4-environment-variables)
5. [How the Code Uses Twilio](#5-how-the-code-uses-twilio)
6. [Development vs Production Behaviour](#6-development-vs-production-behaviour)
7. [OTP Flow — End to End](#7-otp-flow--end-to-end)
8. [User Phone Numbers — Existing, New & Changed](#8-user-phone-numbers--existing-new--changed)
9. [Error Codes & What They Mean](#9-error-codes--what-they-mean)
10. [Rate Limiting & Throttling](#10-rate-limiting--throttling)
11. [Metrics & Health Check](#11-metrics--health-check)
12. [Testing Twilio Locally](#12-testing-twilio-locally)
13. [Production Checklist](#13-production-checklist)
14. [Troubleshooting](#14-troubleshooting)

---

## 1. What Twilio Does in This Project

Twilio is used for **two distinct purposes**:

| Purpose | Twilio Product | When It Fires |
|---|---|---|
| Phone OTP verification (signup / login / password reset / phone change) | **Twilio Verify** | Every time a user needs to prove they own a phone number |
| Transactional SMS (booking confirmations, welcome messages) | **Twilio Messaging API** | After a booking is confirmed or a user signs up |

Both are handled by the singleton [`TwilioService`](backend/src/lib/twilio.ts) class.

---

## 2. Twilio Products Used

### 2a. Twilio Verify (OTP)

Twilio Verify is a managed OTP service. You do **not** generate or store the OTP code yourself — Twilio generates it, sends it via SMS, and validates it. The backend only stores the Verification SID returned by Twilio.

- API base: `https://verify.twilio.com/v2`
- Endpoints used:
  - `POST /Services/{VERIFY_SERVICE_SID}/Verifications` — send OTP
  - `POST /Services/{VERIFY_SERVICE_SID}/VerificationCheck` — verify OTP

### 2b. Twilio Messaging API (SMS)

Used for plain SMS messages (not OTP). The backend sends the message body directly.

- API base: `https://api.twilio.com/2010-04-01`
- Endpoint used:
  - `POST /Accounts/{ACCOUNT_SID}/Messages.json` — send SMS

---

## 3. Twilio Dashboard — Step-by-Step Setup

### Step 1 — Create or Log In to Your Twilio Account

Go to [https://www.twilio.com/console](https://www.twilio.com/console) and sign in or create a free account.

### Step 2 — Get Your Account SID and Auth Token

On the **Console Dashboard** (the home page after login):

- Copy **Account SID** — starts with `AC...`
- Copy **Auth Token** — click the eye icon to reveal it

These map to `TWILIO_ACCOUNT_SID` and `TWILIO_AUTH_TOKEN` in your `.env`.

> **Security:** Never commit these to git. Rotate the Auth Token immediately if it is ever exposed.

### Step 3 — Buy a Phone Number (for SMS)

1. In the left sidebar go to **Phone Numbers → Manage → Buy a number**
2. Search for a number with **SMS capability** enabled
3. Purchase it (free trial accounts get one number with a $15 credit)
4. Copy the number in **E.164 format** (e.g. `+14783129077`)

This maps to `TWILIO_PHONE_NUMBER` in your `.env`.

> **India note:** Twilio numbers cannot send SMS to Indian numbers directly from a US long-code in all cases. For Indian production traffic you must either use an **Alphanumeric Sender ID** (requires DLT registration) or route through a local Indian carrier. Twilio Verify handles this automatically via its own routing — the plain SMS API may need additional configuration for Indian numbers.

### Step 4 — Create a Verify Service

This is the most important step for OTP to work.

1. In the left sidebar go to **Verify → Services**
2. Click **Create new Service**
3. Give it a friendly name (e.g. `Revelis OTP`)
4. Configure the following settings on the service page:

| Setting | Recommended Value | Why |
|---|---|---|
| **Code Length** | 6 | The app expects a 6-digit code |
| **Code Expiry** | 10 minutes | Matches `OTP_EXPIRY_MINUTES=10` in env |
| **Channel** | SMS (default) | The code sends via SMS |
| **Do Not Share Warning** | Enabled | Security best practice |
| **Friendly Name** | Revelis | Shown in the SMS body |
| **Custom Code** | Disabled | Let Twilio generate codes |

5. After saving, copy the **Service SID** — starts with `VA...`

This maps to `TWILIO_VERIFY_SERVICE_SID` in your `.env`.

### Step 5 — (Production Only) Configure Geo Permissions

By default Twilio blocks SMS to many countries. For Indian numbers:

1. Go to **Messaging → Settings → Geo Permissions**
2. Enable **India** under the Asia Pacific section
3. Save

For Verify specifically:
1. Go to **Verify → Services → [Your Service] → Geo Permissions**
2. Enable the countries your users are in

### Step 6 — (Production Only) Set Up Webhooks for Delivery Status

To track SMS delivery failures in your metrics:

1. Go to **Phone Numbers → Manage → Active Numbers → [Your Number]**
2. Under **Messaging**, set the **Status Callback URL** to:
   ```
   https://your-api-domain.com/webhooks/twilio/status
   ```
3. This is optional but recommended for production observability.

### Step 7 — (Production Only) Upgrade from Trial

Trial accounts can only send SMS to **verified caller IDs**. To send to any number:

1. Go to **Billing → Upgrade Account**
2. Add a payment method and upgrade

---

## 4. Environment Variables

### Required Variables

```env
# Twilio Account credentials (from Console Dashboard)
TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_AUTH_TOKEN=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx

# Twilio Verify Service SID (from Verify → Services)
TWILIO_VERIFY_SERVICE_SID=VAxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx

# Twilio phone number for plain SMS (E.164 format)
TWILIO_PHONE_NUMBER=+1xxxxxxxxxx

# SMS provider selector (must be "twilio")
SMS_PROVIDER=twilio
```

### Control Variables

```env
# Set to false in production — enables real Twilio calls
# Set to true in development — bypasses all Twilio calls
AUTH_BYPASS_OTP_VERIFICATION=false

# OTP expiry in minutes (must match Verify Service setting)
OTP_EXPIRY_MINUTES=10

# Max OTP attempts before lockout
OTP_MAX_ATTEMPTS=5
```

### Where to Put Them

| Environment | File |
|---|---|
| Local development | `backend/.env.development` |
| Production | `backend/.env` or Docker secrets at `/run/secrets/` |
| CI / staging | Inject as environment variables in your CI pipeline |

The [`env.ts`](backend/src/config/env.ts) config loader reads Docker secrets from `/run/secrets/` automatically before parsing environment variables, so you can mount secrets as files in Docker without changing any code.

### Production Validation

The app **will refuse to start** in production if any of these are missing and `AUTH_BYPASS_OTP_VERIFICATION` is `false`:

```
TWILIO_ACCOUNT_SID
TWILIO_AUTH_TOKEN
TWILIO_VERIFY_SERVICE_SID
```

This guard is in [`env.ts` lines 222–228](backend/src/config/env.ts:222).

---

## 5. How the Code Uses Twilio

### Core Service

[`backend/src/lib/twilio.ts`](backend/src/lib/twilio.ts) — singleton `TwilioService` class with three public methods:

```
TwilioService
├── validateConnection()   — checks credentials against Twilio API
├── sendOtp()              — sends OTP via Twilio Verify
└── sendSms()              — sends plain SMS via Twilio Messaging API
```

Authentication to Twilio is done via HTTP Basic Auth: `Base64(ACCOUNT_SID:AUTH_TOKEN)` — see [`buildAuthHeader()`](backend/src/lib/twilio.ts:21).

### OTP Service

[`backend/src/modules/auth/otp.service.ts`](backend/src/modules/auth/otp.service.ts) — orchestrates the full OTP flow:

- Calls `twilioService.sendOtp()` when `AUTH_BYPASS_OTP_VERIFICATION=false`
- Stores `'twilio-verify-managed'` as the `otpHash` in the database (the actual code is managed by Twilio, not stored locally)
- Calls `twilioService.verifyOtp()` to check the code the user submits

### SMS Dispatcher

[`backend/src/modules/notifications/providers/twilio.dispatcher.ts`](backend/src/modules/notifications/providers/twilio.dispatcher.ts) — wraps `twilioService.sendSms()` for the notification system. Used for booking confirmations and welcome messages.

### Auth Service (Signup/Login)

[`backend/src/modules/auth/service.ts`](backend/src/modules/auth/service.ts) — calls `twilioService.sendOtp()` directly for the signup and login verification flows, storing the returned `sid` in the `signup_verification_sessions` table.

### Error Normalisation

[`backend/src/lib/twilio/errors.ts`](backend/src/lib/twilio/errors.ts) — maps Twilio error codes to typed application errors:

| Twilio Code | Mapped Error |
|---|---|
| `20404` | `verificationSessionNotFound` |
| `60202` | `otpExpired` |
| `60200`, `60201` | `phoneNotSupported` |
| `60203`, `60204` | `otpAttemptsExceeded` |
| HTTP `429` | `rateLimited` |
| HTTP `400`, `404` | `otpInvalid` |
| anything else | `twilioUnavailable` |

---

## 6. Development vs Production Behaviour

### Development (bypass mode)

When `AUTH_BYPASS_OTP_VERIFICATION=true` (the default in `.env.development`):

- No real Twilio API calls are made
- `sendOtp()` returns a simulated SID like `simulated-verify-sid-{timestamp}`
- `verifyOtp()` accepts **`000000`** or **`123456`** as valid codes
- Test phone numbers starting with `+1555` or `555` are also auto-bypassed even if bypass is `false`
- All events are still audit-logged to the database with `isMock: true`
- Metrics are still incremented

### Production (real mode)

When `AUTH_BYPASS_OTP_VERIFICATION=false`:

- Real Twilio Verify API calls are made
- A 60-second resend throttle is enforced via Redis (`revelis:otp:throttle:{purpose}:{phone}`)
- All OTP events (sent, verified, failed) are audit-logged to the `verification_events` table
- The app will throw at startup if Twilio credentials are missing

---

## 7. OTP Flow — End to End

```
User enters phone number
        |
        v
POST /auth/otp/send
        |
        |-- Rate limit check (Redis)
        |-- twilioService.sendOtp(phoneNumber, purpose)
        |       └── POST /Services/{SID}/Verifications  -->  Twilio sends SMS
        |-- Store OTP record in DB (otpHash = 'twilio-verify-managed')
        └── Return { success: true }

User receives SMS with 6-digit code
        |
        v
POST /auth/otp/verify
        |
        |-- twilioService.verifyOtp(phoneNumber, code, purpose)
        |       └── POST /Services/{SID}/VerificationCheck  -->  Twilio validates
        |-- Mark OTP record as verified in DB
        |-- Clear resend throttle key in Redis
        |-- Provision user if new (signup)
        |-- Update phoneVerifiedAt timestamp
        └── Return { tokens, session, user }
```

### OTP Purposes

The `purpose` field scopes the OTP so a code sent for one action cannot be used for another:

| Purpose | When Used |
|---|---|
| `signup` | New user phone verification |
| `login` | Returning user login |
| `password_reset` | Password reset flow |
| `phone_change` | User changing their phone number |
| `email_change` | User changing their email (phone confirmation) |

---

## 8. User Phone Numbers — Existing, New & Changed

This section covers every scenario involving a user's phone number and how Twilio handles each one.

### 8a. Existing User — Already Registered Phone Number

When a user who already has an account tries to log in with their registered phone number:

**What happens:**
1. The app calls `POST /auth/otp/send` with `purpose: 'login'`
2. The OTP service looks up the user by phone number in the database — the user is found
3. Twilio Verify sends an OTP SMS to that number
4. The user enters the code; Twilio validates it
5. The existing user record is returned with a new session and tokens

**Key behaviour:**
- The `phoneVerifiedAt` timestamp on the user record is updated on every successful verification
- No new user is created — the existing account is used
- If the user has not verified their phone before (edge case), `phoneVerifiedAt` is set for the first time

**What to check if it fails:**
- Confirm the number is stored in E.164 format in the database (e.g. `+919876543210`)
- Check Twilio Console → Verify → Logs for the verification attempt
- Ensure Geo Permissions are enabled for the user's country

---

### 8b. New User — Phone Number Not Yet Registered

When a user signs up with a phone number that does not exist in the system:

**What happens:**
1. The app calls `POST /auth/otp/send` with `purpose: 'signup'`
2. The OTP service checks the database — no user found for this number (this is expected for signup)
3. Twilio Verify sends an OTP SMS to the new number
4. The user enters the code; Twilio validates it
5. A new user account is **automatically provisioned** by [`provisionConsumerUser()`](backend/src/modules/auth/otp.service.ts:324):
   - Username is derived from the last 10 digits of the phone number (e.g. `u9876543210`)
   - If that username is taken, a random 4-character hex suffix is appended
   - `full_name` is set to `'Guest'` — the user fills in their profile later
   - `phoneVerifiedAt` is set immediately
6. A session and tokens are returned

**Key behaviour:**
- No pre-registration is needed — any valid phone number can sign up
- The user account is created only after the OTP is successfully verified (not before)
- Marketing hooks fire after OTP verification (`marketingHooks.onOtpVerified`)

**What to check if it fails:**
- Ensure the phone number is in E.164 format when sent from the app
- Confirm Twilio Geo Permissions allow the destination country
- On a trial Twilio account, the number must be a Verified Caller ID

---

### 8c. User Changing Their Phone Number

When an existing user wants to update their phone number to a new one:

**What happens:**
1. The app calls `POST /auth/otp/send` with `purpose: 'phone_change'` and the **new** phone number
2. Twilio Verify sends an OTP to the **new** number (not the old one)
3. The user enters the code from the new number
4. Twilio validates it; the backend updates the user's `phoneNumber` and `phoneVerifiedAt` in the database
5. The old phone number is no longer associated with the account

**Key behaviour:**
- The OTP is sent to the **new** number to prove the user owns it before the change is committed
- The `purpose: 'phone_change'` scope ensures this OTP cannot be reused for login or signup
- If the new number is already registered to another account, the change will be blocked at the database level (unique constraint on phone number)

**What to check if it fails:**
- Confirm the new number is in E.164 format
- Confirm the new number is not already registered to another user
- Check Twilio Geo Permissions for the new number's country

---

### 8d. Adding a Phone Number to an Account That Has None

If a user account was created without a phone number (e.g. via email/password) and they want to add one:

**What happens:**
1. The app calls `POST /auth/otp/send` with `purpose: 'phone_change'` and the phone number to add
2. Twilio Verify sends an OTP to that number
3. The user verifies it; the backend sets `phoneNumber` and `phoneVerifiedAt` on the user record

**Key behaviour:**
- Same flow as a phone change — the `phone_change` purpose covers both adding and changing
- After verification, the user can log in via phone OTP in addition to any other auth method they have

---

### 8e. Phone Number Format Requirements

All phone numbers **must** be in **E.164 format** before being passed to Twilio. The backend normalises numbers via [`normalizePhoneNumber()`](backend/src/lib/phone.ts) before any Twilio call.

E.164 format rules:
- Starts with `+`
- Followed by country code (no leading zero)
- Followed by subscriber number (no spaces, dashes, or brackets)

| Country | Example |
|---|---|
| India | `+919876543210` |
| USA | `+14155552671` |
| UK | `+447911123456` |

If a number is passed in a local format (e.g. `09876543210` for India), the normaliser converts it. If normalisation fails, the request is rejected with a `BAD_REQUEST` error before Twilio is ever called.

---

### 8f. What Happens When a Number Cannot Receive SMS

Twilio returns error codes `60200` or `60201` when it cannot deliver to a number. The backend maps these to a `PHONE_NOT_SUPPORTED` error (HTTP 400). Common causes:

- The number is a landline
- The number's country is blocked by Geo Permissions
- The carrier blocks short-code or international SMS
- The number is invalid or not in service

**Resolution:**
1. Check Twilio Console → Verify → Logs for the specific error
2. Enable the country in **Verify → Services → [Service] → Geo Permissions**
3. If the number is a landline, Twilio Verify supports voice OTP — this is not currently enabled in the codebase but can be added by changing `Channel: 'sms'` to `Channel: 'call'` in [`sendOtp()`](backend/src/lib/twilio.ts:260)

---

## 9. Error Codes & What They Mean

| Code | HTTP Status | Meaning | Action |
|---|---|---|---|
| `TWILIO_UNAVAILABLE` | 503 | Cannot reach Twilio API or credentials invalid | Check credentials, check Twilio status page |
| `OTP_INVALID` | 400 | Wrong code entered | User should re-enter the code |
| `OTP_EXPIRED` | 400 | Code is older than 10 minutes | User must request a new OTP |
| `OTP_ATTEMPTS_EXCEEDED` | 429 | Too many wrong attempts | User must wait and request a new OTP |
| `PHONE_NOT_SUPPORTED` | 400 | Twilio cannot deliver to this number | Check Geo Permissions in Twilio dashboard |
| `RATE_LIMITED` | 429 | Resend requested within 60 seconds | User must wait 60 seconds |
| `VERIFICATION_SESSION_NOT_FOUND` | 404 | Twilio session expired or invalid | User must request a new OTP |

---

## 10. Rate Limiting & Throttling

Two layers of protection exist:

**Layer 1 — Application rate limiter** (before Twilio is called):

| Limit | Default | Env Variable |
|---|---|---|
| OTP send requests | 3 per 15 minutes per phone | `RATE_LIMIT_OTP_SEND_MAX` / `RATE_LIMIT_OTP_SEND_WINDOW` |
| OTP verify requests | 5 per 15 minutes per phone | `RATE_LIMIT_OTP_VERIFY_MAX` / `RATE_LIMIT_OTP_VERIFY_WINDOW` |

**Layer 2 — Resend throttle** (Redis key, production only):

- Key: `revelis:otp:throttle:{purpose}:{phoneNumber}`
- TTL: 60 seconds
- Set after a successful `sendOtp()` call
- Cleared after a successful `verifyOtp()` call

This prevents users from hammering the resend button and racking up Twilio costs.

---

## 11. Metrics & Health Check

### Health Endpoint

`GET /health` returns Twilio connection status:

```json
{
  "twilio": {
    "status": "ok",
    "error": null
  }
}
```

The health check calls [`twilioService.validateConnection()`](backend/src/lib/twilio.ts:50) which hits `GET /Accounts/{SID}.json` to verify credentials. The result is cached in memory for the lifetime of the process.

### Prometheus Metrics

`GET /metrics` exports these Twilio counters:

| Metric | Description |
|---|---|
| `twilio_sms_sent_total` | Total SMS messages sent (including OTP) |
| `twilio_sms_failed_total` | Total SMS send failures |
| `twilio_delivery_failures_total` | Delivery failures (phone not supported) |
| `otp_generated_total` | Total OTPs generated |
| `otp_verified_total` | Total OTPs successfully verified |
| `otp_failed_total` | Total OTP verification failures |
| `otp_expired_total` | Total OTPs that expired |

---

## 12. Testing Twilio Locally

### Option A — Full Bypass (Recommended for Development)

Set in `backend/.env.development`:

```env
AUTH_BYPASS_OTP_VERIFICATION=true
TWILIO_ACCOUNT_SID=AC00000000000000000000000000000000
TWILIO_AUTH_TOKEN=00000000000000000000000000000000
TWILIO_VERIFY_SERVICE_SID=VA00000000000000000000000000000000
TWILIO_PHONE_NUMBER=+15555555555
```

Use any phone number and enter `000000` or `123456` as the OTP code.

### Option B — Real Twilio with Test Credentials

Twilio provides test credentials that do not charge your account and do not send real SMS:

1. In the Twilio Console go to **Account → API keys & tokens → Test Credentials**
2. Copy the **Test Account SID** and **Test Auth Token**
3. Use test phone numbers: `+15005550006` (valid), `+15005550001` (invalid/blocked)

These test numbers work with the Verify API in test mode.

### Option C — Real Credentials, Verified Numbers Only (Trial Account)

On a free trial account:

1. Go to **Phone Numbers → Verified Caller IDs**
2. Add and verify your personal phone number
3. Use your real credentials — SMS will be sent only to verified numbers

---

## 13. Production Checklist

Before going live, verify every item below:

- [ ] `TWILIO_ACCOUNT_SID` is set to a real `AC...` value
- [ ] `TWILIO_AUTH_TOKEN` is set and not the default/test token
- [ ] `TWILIO_VERIFY_SERVICE_SID` is set to a real `VA...` value from a configured Verify Service
- [ ] `TWILIO_PHONE_NUMBER` is set in E.164 format (e.g. `+14783129077`)
- [ ] `SMS_PROVIDER=twilio` is set
- [ ] `AUTH_BYPASS_OTP_VERIFICATION=false` — the app will refuse to start if this is `true` in production
- [ ] Twilio account is **upgraded** (not trial) so SMS can be sent to any number
- [ ] **Geo Permissions** are enabled for India (or your target country) in both Messaging and Verify
- [ ] Verify Service **Code Length** is set to **6**
- [ ] Verify Service **Code Expiry** is set to **10 minutes** (matching `OTP_EXPIRY_MINUTES`)
- [ ] Redis is configured (`REDIS_URL` or Upstash) — required for resend throttling
- [ ] Health endpoint `GET /health` returns `"twilio": { "status": "ok" }` after deploy
- [ ] Smoke test: send a real OTP to a real phone number and verify it
- [ ] Smoke test: sign up with a brand new phone number end to end
- [ ] Smoke test: log in with an existing registered phone number end to end

---

## 14. Troubleshooting

### "Twilio Verify unavailable" (503)

- Check that `TWILIO_ACCOUNT_SID` and `TWILIO_AUTH_TOKEN` are correct
- Check [https://status.twilio.com](https://status.twilio.com) for outages
- Run `GET /health` — if `twilio.status` is `"error"`, the credentials are wrong or the account is suspended

### OTP SMS not received — Existing User

- Confirm the phone number stored in the database is in E.164 format
- Check Twilio Console → **Verify → Logs** for the verification attempt and its delivery status
- If the number was stored in a local format (e.g. without country code), the normaliser may have failed — check logs for `[TwilioService] sendOtp requested` to see the masked number being used

### OTP SMS not received — New User

- Confirm the phone number sent from the app is in E.164 format
- Check **Geo Permissions** — India may be blocked by default
- On a trial account, confirm the destination number is a **Verified Caller ID**
- Check Twilio Console → **Monitor → Logs → Errors** for delivery error codes

### New user not being created after OTP verification

- Check that `purpose` is `'signup'` — only signup triggers `provisionConsumerUser()`
- Check database logs for unique constraint violations (username collision is handled with retry, but phone number must be unique)
- Check application logs for `[OtpService] Provisioned new consumer user via phone OTP`

### User trying to change phone number gets an error

- Confirm the new number is not already registered to another account (unique constraint)
- Confirm `purpose: 'phone_change'` is being sent — using `'login'` or `'signup'` for a phone change will not update the phone field
- Confirm the new number is in E.164 format

### "Phone not supported" error (codes 60200 / 60201)

- The destination number is in a country or on a carrier that Twilio cannot reach
- Enable the country in **Verify → Services → [Service] → Geo Permissions**
- For Indian numbers, ensure DLT registration is complete if using Alphanumeric Sender IDs

### OTP code always rejected

- Confirm `TWILIO_VERIFY_SERVICE_SID` matches the service in the Twilio Console
- Confirm the user is submitting the code within 10 minutes
- Check that `AUTH_BYPASS_OTP_VERIFICATION=false` in production
- In development with bypass enabled, only `000000` and `123456` are accepted

### "Rate limited" error

- The user requested a new OTP within 60 seconds — this is expected behaviour
- The Redis throttle key `revelis:otp:throttle:{purpose}:{phone}` is still alive
- To reset manually in Redis: `DEL revelis:otp:throttle:login:+91xxxxxxxxxx`

### App refuses to start in production

The startup guard in [`env.ts`](backend/src/config/env.ts:222) throws if:
- `NODE_ENV=production` AND
- `AUTH_BYPASS_OTP_VERIFICATION=false` AND
- Any of `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_VERIFY_SERVICE_SID` is empty

Fix: set all three variables before deploying.

---

## Quick Reference — Twilio Console Pages

| What You Need | Where to Find It |
|---|---|
| Account SID & Auth Token | Console home → Dashboard |
| Test credentials | Account → API keys & tokens → Test Credentials |
| Buy a phone number | Phone Numbers → Manage → Buy a number |
| Verify Service SID | Verify → Services → [Your Service] → Settings |
| Verify logs | Verify → Logs |
| SMS delivery logs | Monitor → Logs → Messaging |
| Error logs | Monitor → Logs → Errors |
| Geo Permissions (SMS) | Messaging → Settings → Geo Permissions |
| Geo Permissions (Verify) | Verify → Services → [Service] → Geo Permissions |
| Verified Caller IDs (trial) | Phone Numbers → Verified Caller IDs |
| Upgrade account | Billing → Upgrade Account |
| Twilio status page | [https://status.twilio.com](https://status.twilio.com) |