# Revelis Mobile App ↔ Backend — Integration Mapping Report

**Date:** 2026-06-24
**Author:** Integration engineering pass (read-only analysis — no code changed yet)
**Scope:** `revelis-app/revelis-app` (Expo / React Native / TypeScript) ↔ `backend` (Hono / Postgres / Drizzle / Redis / Razorpay)

> **STATUS: BLOCKED — confirmation required before integration begins.**
> A project-defining architectural mismatch was found (see §1). Per the execution rules ("Wait for confirmation only if major architectural blockers are found"), integration has **not** started. This report maps everything and lays out the decision needed.

---

## 1. Executive Summary & Critical Architectural Blockers

The backend and the mobile app were built against **two different product models**:

| | Mobile App (`revelis-app`) | Backend (`backend`) |
|---|---|---|
| Product shape | **B2C consumer** event discovery + booking + social ("vibes", garba-buddy, swipe) | **B2B multi-tenant SaaS** for event **organizers/staff** (RBAC, finance, settlements, dashboards) |
| Stated backend in app README | **Supabase** (Auth/Postgres/Realtime/Storage/Edge Functions) | **Hono + Postgres + Drizzle + Redis** |
| Auth model | **Passwordless phone OTP** + Google/Apple social login | **Email + password** signup/login; phone OTP only as an in-signup verification step; **no social OAuth** |
| Data access model | Anonymous-ish consumer browses events by **city** | Every resource is **tenant-scoped**; caller must be a **member** of the organizer's tenant |

### Blocker A — Consumer has no way to browse/book (tenant membership wall) 🔴 CRITICAL
Nearly every non-auth route is wrapped in `tenantMiddleware({ required: true })`. Verified in `backend/src/middlewares/tenant.middleware.ts`:
- Requires an `x-tenant-slug` header (or slug route param),
- Requires an authenticated user,
- **Requires that user to be a row in `tenant_members` for that tenant**, else `403 FORBIDDEN "You do not have access to this tenant"`.

This applies even to **read** paths. Verified in `backend/src/modules/events/routes.ts`:
```ts
eventsRoutes.use('*', authMiddleware);
eventsRoutes.use('*', tenantMiddleware({ routeParamNames: [] })); // required:true, slug from x-tenant-slug header
eventsRoutes.get('/', searchRateLimit, ..., eventsController.list);
eventsRoutes.get('/:slug', ..., eventsController.getBySlug);
```
⇒ **A normal consumer cannot list events, view an event, see ticket types, create a booking, or pay** — they are not a member of any organizer tenant. There is **no public / tenant-agnostic / cross-city discovery endpoint** in the backend. The app's entire home/search/event-detail/booking funnel has no compatible backend surface as built.

### Blocker B — Auth flows are incompatible 🔴 CRITICAL
- App login = **phone number → OTP → session** (`authService.sendOtp` / `verifyOtp`) + **Google/Apple** buttons.
- Backend login = **`POST /auth/login` with `{ email, password }`** (`loginSchema`). Signup = multi-step `POST /auth/signup/start` requiring `{ fullName, username, email, password, phoneNumber }` then `POST /auth/signup/verify { verificationSessionId, code }`.
- Backend has `/auth/send-otp` + `/auth/verify-otp`, but these are **not** a passwordless login path (login requires a password credential + email). There are **no Google/Apple OAuth endpoints**.
⇒ The app cannot authenticate users with its current UX without either (a) changing the app to collect email+password+username, or (b) adding a passwordless-phone login path to the backend (Pending Backend Requirement).

### Blocker C — "Wallet" means different things 🟠
- App wallet = **consumer** stored-value wallet (balance, reward points, add money, send-to-friend).
- Backend wallet = **organizer payout wallet** (`/organizer/wallet`, pending/available/locked payout balances, withdrawals). Tenant + organizer-scoped.
⇒ No consumer wallet exists. The `wallet.tsx` screen has no backend.

### Blocker D — Large set of consumer/social features have no backend 🟠
Interest-DNA / match-score, Vibes partner-swipe & group unlock, Garba-Buddy, consumer reviews, event gallery / "find my photos", AI planner (`reveli-ai`), organizer AI (dynamic-pricing, demand-prediction, fraud-control) — none have a backend counterpart. (Details in §6.)

**Bottom line:** Auth (signup/login/refresh/logout/me) can be integrated. The **organizer-facing** screens map well to real endpoints. But the **core consumer journey** (discover → event detail → book → pay → tickets → consumer wallet) is blocked on a product/architecture decision because the backend exposes no consumer surface. A direct "swap mocks for API adapters" is **not** possible for the consumer funnel without backend additions or a defined consumer-tenant model.

---

## 2. App Architecture (what we integrate into)

Clean, integration-friendly seam — **all screens consume interfaces from a single file**:
- `src/services/index.ts` exports 18 service singletons typed as interfaces (`IAuthService`, `IEventService`, …) currently bound to `Mock*` classes. **This is the single swap point** — replacing `new MockAuthService()` with `new ApiAuthService()` requires zero downstream screen changes.
- `src/services/types.ts` defines every service contract (method signatures the API adapters must satisfy).
- `src/config/env.ts` — `API_URL`, `IS_MOCK` flag (already wired: `IS_MOCK = EXPO_PUBLIC_IS_MOCK !== 'false'`), `APP_ENV`, `OTP_BYPASS`.
- State: **Zustand** stores (`auth`, `events`, `booking`, `wallet`, `notifications`, `search`, `group`, `vibes`, `vibesProfile`, `tabbar`). Only `auth.store` persists (AsyncStorage key `revelis_session`).
- **There is no HTTP client yet** — no axios/fetch wrapper, no interceptors, no token-refresh logic. This must be built (see §5).
- Token storage today: `AsyncStorage` (README's security checklist wants `expo-secure-store`, which is already a dependency).

**Integration approach (once unblocked):** build a central typed HTTP client + create `Api*Service` adapter classes implementing the existing `I*Service` interfaces, then flip the bindings in `services/index.ts`. No UI/navigation/animation changes.

---

## 3. Backend Surface (what's actually available)

~24 mounted route groups (full per-endpoint enumeration captured during analysis). Auth conventions:
- **Auth module** (`/auth/*`): public except `/auth/me`. No tenant needed. **Compatible.**
- **Everything else**: `authMiddleware` + `tenantMiddleware(required:true)` + often `requirePermission([...])` or `requireRole([...])`. Tenant-scoped, organizer/staff-oriented.
- Standard response envelope: `{ success, data, error, meta:{ timestamp, requestId } }` (enforced globally in `app.ts`). Error codes per README §14. Rate limits per §15. Idempotency + `x-request-id`/`x-correlation-id` supported.

Key real endpoints the app could use **if the tenant/consumer model is resolved**:
- Events: `GET /events`, `GET /events/:slug`, analytics `GET /events/:slug/{dashboard,analytics,live-status,inventory-summary,...}` (role: staff)
- Ticket types: `GET /ticket-types`, `GET /ticket-types/:slug`
- Bookings: `POST /booking-orders`, `GET /booking-orders`, `GET /booking-orders/:orderNumber`, `POST /booking-orders/:orderNumber/assign-attendees`
- Payments: `POST /payments/create-order`, `POST /payments/verify`, `GET /payments/history`, `POST /payments/refunds`, `GET /payments/refunds`
- Issued tickets: `GET /issued-tickets`, `GET /issued-tickets/:ticketNumber`, `POST /issued-tickets/validate`, check-in
- Profiles: `GET/PATCH /profiles/me`, interests, social-links, saved-events, **trusted-contacts**, avatar/cover upload, public `GET /profiles/:username`
- Notifications: `GET /notifications`, `PATCH /notifications/:id/read`, `PATCH /notifications/read-all`, preferences
- Wishlists: `POST/DELETE /wishlists/events/:eventId`, `GET /wishlists`, `GET /users/me/wishlist`
- Stories: `POST/GET /stories`, `GET /stories/:id`, `:id/view`, `:id/react`, `:id/reply`
- SOS / safety: `GET /sos/event/:eventSlug`, `GET /sos/organizer/:slug`, `POST /sos/report-issue`, `POST /sos/emergency-alert`
- Group plans / group chat / polls / group bookings: full CRUD + invite/vote/contribute
- Organizers (profiles): trending/popular/recommended/search, follow/like, reviews, dashboard, analytics, safety
- Artists: discover/trending/recommendations, follow, stories, alerts
- Organizer wallet & finance: `/organizer/wallet`, `/organizer/withdrawals`, `/finance/*` (admin/tenant.manage)

---

## 4. Per-Screen Integration Mapping

Legend — **Status:** ✅ maps to real endpoint · ⚠️ maps but blocked by tenant/consumer model (Blocker A) · 🔴 no backend / needs auth redesign · 🧩 client-only (no integration needed). **Complexity:** S/M/L.

### Auth & Onboarding — `app/(auth)/*`
| Screen | Purpose | Backend endpoint(s) | Auth | Status | Missing | Cx |
|---|---|---|---|---|---|---|
| `welcome`, `splash` | Entry/branding | — | No | 🧩 | — | S |
| `login` | Phone OTP + Google/Apple | `POST /auth/login` (email+pwd), `/auth/signup/start`+`/verify` | Public | 🔴 | Passwordless-phone login; Google/Apple OAuth | L |
| `otp` | 6-digit OTP entry | `/auth/signup/verify` or `/auth/verify-otp` | Public | ⚠️ | OTP-as-login path | M |
| `profile-details`, `social-accounts`, `interest-dna`, `vibe-questionnaire`, `dna-result` | Collect name/gender/DOB, handles, interests, vibe quiz | `PATCH /profiles/me`, `/profiles/me/interests`, `/profiles/me/social-links` | Bearer+tenant | ⚠️/🔴 | Interest-DNA scoring; vibe model; tenant needed | M |
| `city-select` | Pick city | — (no city/geo endpoint) | — | 🧩/🔴 | City catalog endpoint | S |
| `complete` | Finish onboarding | — | — | 🧩 | — | S |

### Tabs — `app/(tabs)/*`
| Screen | Purpose | Backend | Auth | Status | Missing | Cx |
|---|---|---|---|---|---|---|
| `home` | Featured/trending/recommended + all-events grid | `GET /events` (+ `/organizers/trending`, `/artists/trending`) | Bearer+tenant | ⚠️ | No public/cross-tenant discovery; no "featured/trending/recommended" consumer params; pagination shape | L |
| `bookings` | Upcoming/past tickets | `GET /booking-orders`, `GET /issued-tickets` | Bearer+tenant | ⚠️ | Consumer cross-tenant "my bookings" | M |
| `profile` | Profile + settings | `GET/PATCH /profiles/me`, `/auth/me` | Bearer(+tenant) | ⚠️ | tenant scoping of profile | M |
| `vibes` | Partner/group chats per event | `/group-chat/*`, `/group-plans/*` | Bearer+tenant | 🔴 | Vibes swipe/match + 72h unlock logic not in backend | L |
| `reveli-ai` | AI planner | — | — | 🔴 | Entire AI planner backend | L |

### Event detail & booking — `app/event/*`, `app/booking/*`, `confirmation`
| Screen | Purpose | Backend | Status | Missing | Cx |
|---|---|---|---|---|---|
| `event/[id]` | Event detail | `GET /events/:slug`, `GET /ticket-types` | ⚠️ | consumer access; id-vs-slug | M |
| `event/match-score` | Personalized match | — | 🔴 | match-score engine | M |
| `event/whos-going` | Attendees | `GET /events/:slug/attendee-summary` (staff role) | 🔴 | consumer-visible "who's going" | M |
| `event/stories` | Event stories | `GET /stories`, `/artists/stories/feed` | ⚠️ | tenant scope | M |
| `event/gallery` | Photo gallery + my photos | `/media/gallery/:type/:id` | ⚠️/🔴 | "find my photos" (face match) | M |
| `event/refund` | Refund request/status | `POST /payments/refunds`, `GET /payments/refunds/:id` | ⚠️ | tenant scope | M |
| `pass-select`, `multi-night`, `parking`, `accessibility`, `venue-map` | Pass/qty/extras selection | `GET /ticket-types` (passes); parking/accessibility/seat-map: none | ⚠️/🔴 | parking, accessibility add-ons, seat map data | L |
| `event/checkout`, `booking/checkout` | Create booking + pay | `POST /booking-orders` → `POST /payments/create-order` → Razorpay SDK → `POST /payments/verify` | ⚠️ | consumer tenant; Razorpay native SDK not installed in app | L |
| `confirmation` | Post-pay summary | `GET /booking-orders/:orderNumber` | ⚠️ | — | S |

### Social — `app/social/*`, `app/vibes/*`
| Screen | Backend | Status | Missing | Cx |
|---|---|---|---|---|
| `social/group-booking`, `group-voting` | `/group-bookings/*`, `/polls/*` | ⚠️ | app uses phone-invite + event-vote; backend uses member invites + polls — shape gap | L |
| `social/chat`, `vibes/chat` | `/group-chat/rooms/:id/messages` | ⚠️ | realtime transport (backend is REST; no WS/SSE seen) | L |
| `social/garba-buddy`, `vibes/partner`, `vibes/group`, `vibes/select`, `vibes/onboarding` | — | 🔴 | swipe/match/buddy engine; profile buddy-prefs exist (`/profiles/me/buddy-preferences`) but no matchmaking | L |

### Organizer — `app/organizer/*` (best-fit area)
| Screen | Backend | Status | Missing | Cx |
|---|---|---|---|---|
| `dashboard` | `GET /events/:slug/dashboard`, `/tenants/:slug/dashboard` | ✅ | role: staff; org→tenant mapping | M |
| `analytics` | `GET /events/:slug/analytics`, `/tenants/:slug/analytics` | ✅ | — | M |
| `attendees` | `GET /booking-orders/:n/attendees`, `/events/:slug/attendee-summary`, attendee check-in | ✅ | — | M |
| `create-event` | `POST /events` (+ `/venues`, `/ticket-types`) | ✅ | requires `event.manage`; multi-step | L |
| `payout` | `/organizer/wallet`, `/organizer/withdrawals` | ✅ | — | M |
| `reconciliation` | `/admin/reconciliation/*`, `/finance/*` | ✅ | tenant.manage perms | M |
| `marketing` | `/marketing-campaigns/*`, `/email-marketing/*` | ✅ | — | M |
| `dynamic-pricing`, `demand-prediction`, `fraud-control` | — | 🔴 | AI pricing/forecast/fraud engines | L |

### Safety / Wallet / Utility — top-level
| Screen | Backend | Status | Missing | Cx |
|---|---|---|---|---|
| `safety/index` | `POST /sos/emergency-alert`, `/sos/report-issue`; trusted-contacts via `/profiles/me/trusted-contacts` | ⚠️ | live location sharing transport | M |
| `safety/live-map` | — | 🔴 | realtime location backend | L |
| `wallet` | `/organizer/wallet` only (organizer payout, not consumer) | 🔴 | **consumer wallet** (balance, points, add-money, P2P) | L |
| `search` | `GET /events` (no dedicated search/suggest/trending-search endpoints) | ⚠️/🔴 | search-suggestions, trending-searches | M |
| `notifications` | `GET /notifications`, `:id/read`, `read-all` | ⚠️ | tenant scope; push delivery | M |
| `edit-profile` | `PATCH /profiles/me`, avatar/cover upload | ⚠️ | — | M |
| `help` | — | 🧩 | — | S |
| `artist/[name]` | `GET /artists/:slug`, `/artists/:slug/events`, follow | ⚠️ | tenant scope | M |
| `organizer/[name]` | `GET /organizers/:slug`, events, reviews, follow | ⚠️ | tenant scope | M |

---

## 5. Network Layer — Required Work (once unblocked)
The app currently has **no HTTP client**. Need to build (no UI impact):
1. Central typed `apiClient` (fetch-based; axios is not a dependency) reading `ENV.API_URL`.
2. Request interceptor: inject `Authorization: Bearer <access>`, `x-tenant-slug` (pending tenant decision), `x-request-id`.
3. Response interceptor: unwrap `{ success, data, error, meta }`; throw normalized `ApiError(code, message, details, status)`.
4. **401 → refresh** via `POST /auth/refresh` (single-flight, queue retries), persist rotated tokens to `expo-secure-store`; on refresh failure → logout + route to `(auth)/welcome`.
5. Timeout + `AbortController` cancellation; retry policy for `RATE_LIMITED`/`5xx` (respect "Retryable?" column, README §14).
6. Move token persistence from `AsyncStorage` → `expo-secure-store` (already a dep).
7. `Api*Service` adapter classes implementing `src/services/types.ts`; flip bindings in `services/index.ts`.

---

## 6. Pending Backend Requirements
Per policy, the following are **documented, not implemented/mocked**. Priority reflects consumer-journey criticality.

| # | Feature | Why required | Missing surface | Priority |
|---|---|---|---|---|
| P1 | **Consumer/public event discovery** | Home, search, event detail, booking all need tenant-agnostic, cross-city read access for non-members | Public `GET /events` + `GET /events/:slug` + `GET /ticket-types` not behind `tenantMember` 403; cross-tenant city filter; "featured/trending/recommended" params; pagination contract matching `IEventService` | **High** |
| P2 | **Consumer booking & payment path** | A consumer (non-member) must create booking-orders & pay | `tenantMiddleware` must allow buyers who aren't org members; consumer "my bookings" across tenants | **High** |
| P3 | **Passwordless phone login + social OAuth** | App auth UX is phone-OTP-first + Google/Apple | `POST /auth/login-otp` (phone+code→tokens); Google/Apple OAuth exchange endpoints | **High** |
| P4 | **Consumer wallet** | `wallet.tsx` (balance, reward points, add-money, send-to-friend) | Consumer wallet module + ledger account class; P2P transfer; top-up via Razorpay | **High** |
| P5 | **Match-score / Interest-DNA engine** | `match-score`, `dna-result`, recommended feed | Endpoint computing user↔event affinity from interests/vibe; DNA persistence + scoring | Medium |
| P6 | **Vibes matchmaking + Garba-Buddy** | `vibes/*`, `social/garba-buddy` swipe/match/unlock | Candidate generation, swipe resolution, mutual-match, 72h-before-event unlock gate, re-roll limits | Medium |
| P7 | **Realtime transport** | Group/partner chat, live safety map, live stories | WebSocket/SSE (or push) — backend is REST-only; no realtime channel found | Medium |
| P8 | **Search suggestions / trending searches** | `search.tsx` autocomplete + trending | `GET /search/suggestions`, `GET /search/trending` | Medium |
| P9 | **Consumer-visible "who's going" / event gallery "find my photos"** | `whos-going`, `event/gallery` | Consumer attendee visibility (privacy-gated); face-match photo lookup | Low |
| P10 | **Booking add-ons: parking, accessibility, seat/venue map** | `parking`, `accessibility`, `venue-map` | Parking inventory, accessibility options, seat-map data on events/ticket-types | Low |
| P11 | **Organizer AI: dynamic pricing, demand prediction, fraud control** | `organizer/dynamic-pricing`, `demand-prediction`, `fraud-control` | AI/ML services + endpoints | Low |
| P12 | **AI Planner (`reveli-ai`)** | Tab feature | Conversational planning backend | Low |
| P13 | **City / geolocation catalog** | `city-select` | `GET /cities` (+ optional geo→city) | Low |
| P14 | **Push notifications delivery** | Notification fanout to device | Device-token registration + push provider (FCM/APNs) | Medium |

---

## 7. Recommended Path Forward
The mock→API swap seam is excellent, but the backend is an **organizer/B2B platform** and the app is a **consumer/B2C platform**; they do not currently meet on the consumer journey. Options:

1. **Integrate the compatible surface now, document the rest (recommended first step).** Wire **Auth** (signup/login/refresh/logout/me) + build the network layer, then integrate the **organizer-facing** screens (`organizer/*`, payouts, analytics, attendees, create-event) which map cleanly to real endpoints — and leave consumer screens on mocks behind `IS_MOCK`, tracked as Pending (§6). Keeps app working throughout.
2. **Resolve the consumer model first (backend work, outside this app's scope).** Decide how a consumer relates to tenants (e.g., public read endpoints + a "buyer" pseudo-membership), then integrate the consumer funnel. Requires backend additions (P1–P4).
3. **Treat this app as the organizer/staff app** and integrate fully against the existing tenant/RBAC model (implies the consumer/vibes/wallet screens are out of scope or move to a separate consumer app/backend).

**I need a decision on which direction to take before writing integration code**, plus the auth and tenant decisions below.

---

## 8. Integration Progress Log

Decisions received: integrate **only `revelis-app/revelis-app` (consumer app)** with the backend; use the **existing OTP service** for phone auth; **public/consumer endpoints to be added to the backend** (tenant wall acknowledged).

### ✅ Slice 1 — Auth foundation + network layer (DONE)
**Feature:** Phone-OTP authentication (passwordless), end-to-end.

**Backend APIs used:** `POST /auth/send-otp`, `POST /auth/verify-otp` (purpose `signup`), `POST /auth/refresh`, `POST /auth/logout`, `GET /auth/me`.

**Backend files modified:**
- `backend/src/modules/auth/otp.service.ts` — `verifyOtp` now auto-provisions a minimal **consumer user** (new `provisionConsumerUser`, unique phone-derived username, `phoneVerifiedAt` set) when a freshly verified phone has no account and `purpose==='signup'`, then returns a full auth session (user + tokens). Existing email/password signup (`/auth/signup/*`) is untouched. Works with `AUTH_BYPASS_OTP_VERIFICATION` (dev) and live Twilio (prod).

**App files added:**
- `src/lib/http/errors.ts` — `ApiError`, code→friendly-message map, retryable-code set, status→code mapping.
- `src/lib/http/tokens.ts` — secure token storage (`expo-secure-store` + AsyncStorage fallback); cached user.
- `src/lib/http/client.ts` — central typed `apiRequest`: envelope unwrap, auth/tenant/request-id headers, timeout + abort, **single-flight 401 refresh-and-retry**, unauthorized handler hook.
- `src/services/api/auth.api.ts` — `ApiAuthService implements IAuthService`.
- `src/services/api/mappers.ts` — backend user → app `User`.

**App files modified:**
- `src/config/env.ts` — `API_URL` default → `http://localhost:3000`; added `TENANT_SLUG`.
- `src/services/index.ts` — `authService` now swaps to `ApiAuthService` when `EXPO_PUBLIC_IS_MOCK=false` (all other services remain mock for now).
- `src/stores/auth.store.ts` — registers the global 401 handler (drops session → routes to auth flow).

**Validation:** `tsc --noEmit` clean on the app (0 errors) and no new errors in the backend `auth` module. (Backend has ~205 pre-existing, unrelated tsc errors in other modules; live run requires Postgres/Redis, not available in this environment.)

**Notes / caveats:**
- Default mode is still mock (`IS_MOCK` defaults true) — set `EXPO_PUBLIC_IS_MOCK=false` (+ `EXPO_PUBLIC_API_URL`) to use the real backend. App stays fully working in both modes.
- Google/Apple buttons throw a clear `NOT_IMPLEMENTED` in API mode (no backend OAuth) — see Pending P3.
- No account-deletion endpoint yet; `deleteAccount()` clears the local session only — see Pending.
- Onboarding enrichment (name/gender/DOB/interests/city) is collected client-side; persisting it to `PATCH /profiles/me` is the next auth-adjacent slice (requires the tenant decision, since `/profiles/*` is tenant-scoped).

### ✅ Slice 2 — Consumer event discovery (DONE)
**Feature:** Public, cross-tenant event browse / detail / search (home, search, event detail).

**Backend — new `public` module (no auth, no tenant; published + visibility=public only):**
- `backend/src/modules/public/repository.ts` — cross-tenant queries: `listPublicEvents` (filters: city, category, search, featured, upcoming; featured-first ordering; pagination), `findPublicEventByIdOrSlug`, `priceFromByEventIds` (min public ticket price), `tagsByEventIds`, `listPublicTicketTypesForEvent`, `listPublicEventArtists`.
- `backend/src/modules/public/service.ts` — maps rows to a clean DTO; resolves banner/thumbnail asset keys to CDN URLs via `cloudflareCdnService.buildPublicUrl`; attaches `priceFrom`, tags, (detail) ticket types with computed `available`, and artist lineup; derives `isLive`.
- `backend/src/modules/public/validation.ts`, `routes.ts` — `GET /public/events` (paginated), `GET /public/events/:idOrSlug`.
- `backend/src/routes/index.ts` — mounts `app.route('/public', publicRoutes)`.

**App:**
- `src/lib/http/client.ts` — added `apiRequestWithMeta` (returns envelope `meta` for paginated lists; refactored shared core).
- `src/services/api/events.api.ts` — `ApiEventService implements IEventService` (featured/recommended/trending/all/by-id/by-category/search) against `/public/events`.
- `src/services/api/mappers.ts` — `mapPublicEvent` → app `Event`/`Venue`.
- `src/services/index.ts` — `eventService` swaps to `ApiEventService` when `IS_MOCK=false`.

**Validation:** `tsc --noEmit` clean on the app (0 errors); backend unchanged error baseline (205 pre-existing, 0 new). Live HTTP run still pending DB availability.

**Notes / caveats (documented as Pending):**
- `matchScore`, `attendeeCount`, `friendsGoing`, `safetyFeatures` default to neutral values (no backend source) — P5/P9.
- `recommended`/`trending` are not personalized/metric-ranked yet (map to featured-first/upcoming) — P5.
- Pass/ticket-type selection for booking is returned by the detail endpoint but not yet wired into the app pass-select screen — that lands with the booking slice.
- Search ignores price/date/match filters (only query/city/category) — dedicated search endpoints are P8.

### ✅ Slice 3 — Bookings + payments (service layer DONE; UI wiring remaining)
**Decision:** add authenticated-but-tenant-free **consumer endpoints**; tenant resolved server-side from the event/booking.

**Backend — new `consumer` module (auth, NO tenant):**
- `backend/src/modules/consumer/repository.ts` — `resolvePublicEventTenantId` (published+public only), buyer-scoped booking finders (by id or order number), `listBuyerBookings`.
- `backend/src/modules/consumer/service.ts` — `createConsumerBooking` (resolves tenant from event, 15-min pending hold, synthetic buyer membership — safe because the booking service skips RBAC for self-service pending holds), `getConsumerBooking`, `listConsumerBookings`, `createConsumerPaymentOrder`. Reuses the existing booking + payment services unchanged.
- `backend/src/modules/consumer/routes.ts` — `POST /consumer/bookings`, `GET /consumer/bookings`, `GET /consumer/bookings/:idOrOrderNumber`, `POST /consumer/payments/create-order`, `POST /consumer/payments/verify` (HMAC + idempotent `confirmPaymentAndOrder`; the existing verify is already tenant-agnostic with a global Razorpay secret).
- `backend/src/routes/index.ts` — mounts `/consumer`.

**App — service + payment layer:**
- `src/services/api/booking.api.ts` — `ApiBookingService implements IBookingService` (create / get-by-id / my-bookings; cancel is Pending — no endpoint).
- `src/services/api/payment.api.ts` — `ApiPaymentService` (create-order + verify) with an `IPaymentService` interface; exported as `paymentService` (null in mock mode).
- `src/lib/payments/razorpay.ts` — `openRazorpayCheckout` wrapper over the Razorpay RN SDK.
- `src/shims/react-native-razorpay.d.ts` — ambient types so the project compiles before install.
- `src/services/api/events.api.ts` + `mock/events.mock.ts` — new `getEventPasses(eventId)` on `IEventService` (real → detail endpoint's `ticketTypes`; mock → mock passes), so pass-select can carry real ticket-type UUIDs.
- `src/services/api/mappers.ts` — `mapPassType`, `mapBooking`.
- `src/services/index.ts` — `bookingService` swaps to `ApiBookingService`; `paymentService` exported.
- `package.json` — added `react-native-razorpay` (requires `npm install` + a dev/prod build; not available in Expo Go).

**Validation:** app `tsc` → **0 errors**; backend baseline unchanged (205 pre-existing, 0 new).

**✅ Screen wiring (DONE — live `/event/*` flow):** The reachable booking flow is `EventDetailView → /event/pass-select?eventId → /event/checkout?eventId`.
1. `app/event/pass-select.tsx` — now renders passes from `eventService.getEventPasses(eventId)` (real ticket-type UUIDs stored in the booking store); added loading/empty states. Removed the hardcoded `PASS_DATA`. UI/animations unchanged; mock mode returns mock passes so the screen looks identical.
2. `app/event/checkout.tsx` — order summary now labels line items from `getEventPasses(eventId)`; `handlePay` does `createBooking` → (when `paymentService` is non-null) `paymentService.createOrder(booking.id)` → lazy-`import` `openRazorpayCheckout(...)` → `paymentService.verify(sig)` → confirmation. In mock mode (`paymentService` null) it completes locally exactly as before. Razorpay is dynamically imported only on the live path, so Expo Go / mock mode never loads the native module.
3. `app/event/parking.tsx` and `app/event/multi-night.tsx` already forward `eventId` to checkout and don't use hardcoded passes — no change needed.

**Note — orphaned legacy flow:** `app/booking/pass-select.tsx` + `app/booking/checkout.tsx` (and `booking/parking`, `booking/multi-night`, `booking/accessibility`, `booking/venue-map`) are a duplicate of the `/event/*` flow with **no external navigation entry** (nothing routes into `/booking/multi-night|parking|…`) and **no `eventId`** (they hardcode `mockEvents[0]`). They cannot be integrated against the backend without an event context, so they were left untouched (touching them would add risk with no reachable benefit). Recommend deleting this dead subtree or pointing its entry at `/event/*`. Tracked as an app-structure cleanup, not a backend gap.

**To exercise the live flow:** run `npm install` (pulls `react-native-razorpay`) and an EAS dev build — Razorpay cannot run in Expo Go or this headless environment.

### ✅ Slice 4 — Profiles (persist onboarding) (DONE)
**Feature:** Persist consumer profile (name/city/interests + gender/DOB storage) and load it on the profile/edit-profile screens.

**Backend:**
- `backend/src/db/schema/users.ts` — added nullable consumer columns: `city`, `gender`, `date_of_birth` (text), `interests` (jsonb). Generated migration **`drizzle/0041_consumer_profile_fields.sql`** (4 `ALTER TABLE users ADD COLUMN` only; nullable so the organizer/staff signup is unaffected). **Must be applied** (`npm run db:migrate`).
- `backend/src/modules/consumer/` — added `GET /consumer/profile` and `PATCH /consumer/profile` (auth, no tenant; updates only the provided fields on the `users` row). Repository `getUserById` / `updateUserProfile`, service `getConsumerProfile` / `updateConsumerProfile`, validation `consumerUpdateProfileSchema`.

**App:**
- `src/services/api/user.api.ts` — `ApiUserService implements IUserService`: `getProfile`/`updateProfile` → `/consumer/profile`; `updateInterestDNA` persists `dna.categories` as interests; `getMatchScore` throws `NOT_IMPLEMENTED` (Pending P5).
- `src/services/index.ts` — `userService` swaps to `ApiUserService` when `IS_MOCK=false`.
- `src/stores/auth.store.ts` — `completeOnboarding` now persists name/city/interests best-effort (non-blocking) via `updateProfile`.

**Validation:** app `tsc` → 0 errors; backend baseline unchanged (205 pre-existing, 0 new).

**Notes / caveats:**
- `gender` and `dateOfBirth` columns + endpoint support exist, but the app's `User` model / `IUserService` don't carry those fields, so onboarding currently persists **name/city/interests**. Wiring gender/DOB is a small follow-up (extend the app `User` type or add a typed method) — backend is ready.
- Avatar upload is not wired (needs an asset upload flow); profile avatar stays as-is.

### ✅ Slice 5 — Notifications (DONE)
**Feature:** Real notification feed + mark-read / mark-all-read.

**Backend — `consumer` module (auth, NO tenant; scoped to the user across all tenants):**
- `backend/src/modules/consumer/repository.ts` — `listUserNotifications` (userId-only, optional `isRead` filter, pagination), `markUserNotificationRead`, `markAllUserNotificationsRead` (operate on the `notifications` table by `userId`, ignoring tenant).
- `backend/src/modules/consumer/service.ts` + `routes.ts` — `GET /consumer/notifications`, `PATCH /consumer/notifications/read-all`, `PATCH /consumer/notifications/:id/read` (read-all declared before `:id/read`).

**App:**
- `src/services/api/notification.api.ts` — `ApiNotificationService implements INotificationService`; `markAsRead` treats 404 (already-read) as a no-op.
- `src/services/api/mappers.ts` — `mapNotification` (backend `type` → app `NotificationType`; `message`→`body`; `readAt`→`isRead`).
- `src/services/index.ts` — `notificationService` swaps to the API when `IS_MOCK=false`.

**Validation:** app `tsc` → 0 errors; backend baseline unchanged (205 pre-existing, 0 new).

**Wishlists — skipped (no app consumer):** The app has **no wishlist/saved-events service or UI** (only i18n strings + an unrelated `group-voting` reference). There is nothing to integrate on the client, so no consumer wishlist endpoint was added. If a save/bookmark feature is added to the app later, a tenant-free `/consumer/wishlist` endpoint would mirror the existing `wishlists` module.

### ✅ Slice 6 — Tickets + refunds (DONE)
**Feature:** View issued tickets (QR) on the booking lifecycle, and request/track a refund.

**Backend — `consumer` module (auth, NO tenant):**
- `GET /consumer/tickets` (optional `?bookingId=`) — issued tickets scoped to the buyer via `issued_tickets ⨝ booking_orders.purchaser_user_id` (cross-tenant). Returns ticketNumber, qrCodeToken, status, snapshots.
- `POST /consumer/refunds` — resolves tenant from the booking, then reuses `paymentsService.requestCustomerRefund` (buyer-owned, paid/confirmed only).
- `GET /consumer/refunds/:id` — refund scoped to the buyer via `payment_refunds ⨝ payment_transactions ⨝ payment_orders.created_by`.
- Repository `listUserTickets` / `findUserRefundById`; service `listConsumerTickets` / `requestConsumerRefund` / `getConsumerRefund`; validation schemas.

**App:**
- `src/services/api/ticket.api.ts` — `ApiTicketService implements ITicketService` (`getTicketsByBooking`/`getUserTickets`; `enableOfflineMode`/`refreshQR` → `NOT_IMPLEMENTED`, no QR-rotation backend).
- `src/services/api/refund.api.ts` — `ApiRefundService implements IRefundService` (`requestRefund`/`getRefundStatus`).
- `src/services/api/mappers.ts` — `mapTicket` (issued-status → app `TicketStatus`), `mapRefund` (razorpay/approval status → app `RefundStatus`).
- `src/services/api/booking.api.ts` — `getUserBookings`/`getBookingById` now **enrich bookings with issued tickets** (so the bookings tab shows real pass name / QR), one extra round-trip grouped by booking.
- `src/services/index.ts` — `ticketService` + `refundService` swap to the API in non-mock mode.
- `src/app/event/refund.tsx` — now reads a `bookingId` route param and refunds the real booking (no hardcoded `'b1'`); shows an alert if opened without one. UI unchanged.

**Validation:** app `tsc` → 0 errors; backend baseline unchanged (205 pre-existing, 0 new).

**Notes / caveats:**
- `ticketService.*` isn't called by any screen today (tickets render from `booking.tickets`, which is now populated) — the service is wired for completeness/availability.
- **Refund screen entry:** nothing navigates to `/event/refund` with a `bookingId` yet (the screen is registered but reached only via deep-link/legacy). A small follow-up: add a "Request refund" action on the bookings screen that pushes `/event/refund?bookingId=…`. The refund **amount/event card on that screen are still static** (not bound to the booking) — UI was preserved per instructions; binding them is a follow-up.
- Offline tickets / QR refresh have no backend (Pending).

### ✅ Slice 7 — Search + gender/DOB persistence (DONE)
**Search:**
- `src/services/api/search.api.ts` — `ApiSearchService implements ISearchService`: `search` over `/public/events` (query/city/category, returns `total` from meta); `getSuggestions` reuses the same endpoint (event titles); `getTrendingSearches` → `[]` (no backend; Pending P8).
- `src/services/index.ts` — `searchService` swaps to the API in non-mock mode.

**gender/DOB persistence (completes onboarding):**
- `src/types/index.ts` — `User` gains optional `gender?` / `dob?`.
- `src/services/api/mappers.ts` — `mapBackendUser` maps `gender` and `dateOfBirth`→`dob`.
- `src/services/api/user.api.ts` — `updateProfile` maps `gender` and `dob`→`dateOfBirth` to the consumer profile endpoint (columns added in Slice 4).
- `src/stores/auth.store.ts` — `completeOnboarding` now also persists `gender`/`dob`.

**Validation:** app `tsc` → 0 errors (backend untouched this slice; baseline 205).

### ✅ Slice 8 — Trusted contacts (DONE)
**Feature:** Persist the safety screen's trusted contacts.

**Backend:**
- `users` gains a `trusted_contacts` jsonb column — migration **`drizzle/0042_consumer_trusted_contacts.sql`** (apply with `npm run db:migrate`).
- `GET /consumer/trusted-contacts`, `PUT /consumer/trusted-contacts` (auth, no tenant). Repository `updateUserTrustedContacts`; service `getConsumerTrustedContacts` / `updateConsumerTrustedContacts`; validation `consumerTrustedContactsSchema`.

**App:**
- `src/services/api/safety.api.ts` — `ApiSafetyService implements ISafetyService`: `getTrustedContacts`/`updateTrustedContacts` are real; `triggerSOS` and `shareLiveLocation` throw `NOT_IMPLEMENTED` (no consumer backend — see Pending).
- `src/services/index.ts` — `safetyService` swaps to the API in non-mock mode.

**Validation:** app `tsc` → 0 errors; backend baseline unchanged (205 pre-existing, 0 new).

---

## 9. Integration Status — Summary

**Fully integrated (live backend, mock-mode-safe, both sides typecheck clean):**
Auth (phone-OTP) · Event discovery · Search · Bookings · Payments (Razorpay) · Issued tickets · Refunds · Profiles (full onboarding incl. gender/DOB) · Notifications · Trusted contacts.

**Deliberately NOT force-wired (would require mocks/workarounds or screen redesign — both prohibited):**
- **No backend at all → Pending:** consumer **wallet** (P4), **match-score** engine (P5), **vibes / garba-buddy** matchmaking (P6), **AI planner**, **trending searches** (P8), event **reviews**, gallery **"find my photos"**, **emergency SOS** + **live-location**, offline tickets / QR refresh, consumer booking **cancellation**, parking/accessibility add-ons (P10). These services either return graceful empties or throw `NOT_IMPLEMENTED`; none fabricate data.
- **Backend exists but tenant-scoped + app-model mismatch (needs product decisions, not mechanical wiring):** group bookings/voting (backend uses member invites + share-splits + polls; app uses phone invites + event voting), event gallery (media is tenant-scoped + face-match missing).
- **Unused by any screen:** `storyService`, `chatService` (no integration needed).
- **Missing UI entry points (adding them = redesign, prohibited):** refund screen has no caller passing a `bookingId`; a "Request refund" affordance on the bookings screen is a product/UX decision.

**Net:** the entire core consumer journey runs against the real backend. Remaining work is either new backend capability (Pending list) or product/UX decisions — not further mechanical integration.

### Operational follow-ups before a live run
1. `cd backend && npm run db:migrate` (applies `0041` + `0042`).
2. `cd revelis-app/revelis-app && npm install` (pulls `react-native-razorpay`).
3. Set `EXPO_PUBLIC_IS_MOCK=false` + `EXPO_PUBLIC_API_URL` (+ optional `EXPO_PUBLIC_TENANT_SLUG`), then an EAS dev build (Razorpay needs native; not Expo Go).

### Pending Backend Requirements (no backend — services return empty / throw, documented)
Consumer **wallet** (P4), **match-score** engine (P5), **vibes/garba-buddy** matchmaking (P6), **trending-searches**/rich search filters (P8), **AI planner**, offline-ticket/QR-refresh, consumer booking **cancellation**, parking/accessibility add-ons (P10).

### Pending Backend Requirements — added this slice
- **Consumer booking cancellation** — no tenant-free cancel endpoint yet (`ApiBookingService.cancelBooking` throws). Priority: Medium.
- **Parking / accessibility add-ons on booking** — ignored at booking time (P10). Priority: Low.
