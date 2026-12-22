# Revelis Console — Organizer & Superadmin Dashboard

A single web console to run the whole Revelis platform (Navratri / Garba event
ticketing). It sits alongside the two mobile clients:

- **`revelis-app`** — consumer app (Expo / React Native)
- **`revelis-onground-app`** — gate / entry-ops app (Expo / React Native)
- **`revelis-dashboard`** — *this project*, the organizer + superadmin web console (Next.js)

It reuses the same dark-neon design language (pink → purple → blue gradient,
near-black surfaces, Poppins) and the same domain vocabulary as the mobile apps.

## Stack

- **Next.js 16** (App Router) · **React 19** · **TypeScript**
- **Tailwind CSS v4** (theme tokens in `src/app/globals.css`)
- **Recharts** for analytics · **lucide-react** for icons
- Fully **mock-data driven** (`src/lib/mock.ts`) — no backend required, mirroring
  the mock-service pattern used in `revelis-app`.

## Run it

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # production build (all pages prerender statically)
npm run lint
```

## Login & roles

The console is gated by a **mock login** at `/login`. Role (and therefore which
modules are visible) is derived from the account you sign in with — there is no
manual switcher. Superadmin-only modules (Organizers, Users, Reconciliation) are
hidden from the organizer view.

### Money model

Revelis collects **all** ticket payments and handles **refunds** centrally
(platform / superadmin responsibility). Organizers do not process payments or
refunds. Instead, an organizer's net proceeds (`sales − 6% platform fee −
refunds`) are paid out **manually by cheque** — an advance a few days before the
event, and the balance once it finishes — tracked on the **Settlements** page.

As a result, the organizer view hides platform-internal money tooling
(Instant Refunds, Event Wallet, Reconciliation) and the on-ground/social
moderation surfaces; it keeps only what's relevant to running their events and
seeing their settlements.

### Demo accounts

Two seeded demo accounts (one-tap cards on the login page):

| Role | Email | Password |
|------|-------|----------|
| Organizer (Soulbeats Productions) | `organizer@revelis.app` | `demo1234` |
| Superadmin (Platform Admin) | `admin@revelis.app` | `demo1234` |

How it works:
- `AuthProvider` (`src/components/auth-context.tsx`) holds the session and
  persists it to `localStorage`, so a refresh keeps you signed in.
- `authenticate()` in `src/lib/mock.ts` validates credentials against the demo
  accounts and returns the user (minus password).
- `RequireAuth` (`src/components/require-auth.tsx`) wraps the dashboard layout and
  redirects to `/login` when there's no session.
- The topbar shows the signed-in identity, a role badge, and **Sign out**.

## Feature coverage

Every feature from `../FEATURES.md` has a dedicated module:

| # | Feature | Route |
|---|---------|-------|
| 1 | Interest DNA profiling | `/dna` |
| 2 | Event match score | _consumer-app feature; no org dashboard page_ |
| 3 | Weekend planner | _consumer-app feature; no org dashboard page_ |
| 4 | Swipe discovery feed | _not in mobile app (deck-swipe is vibes-only); removed_ |
| 5 | Group booking & split pay | _consumer-app feature; no org dashboard page_ |
| 6 | Group voting | _consumer-app feature; no org dashboard page_ |
| 7 | 3-tap express checkout | `/checkout` |
| 8 | Offline ticketing mode | _on by default; configured in onboarding_ |
| 9 | AI bot detection | _(platform-internal; no dashboard page)_ |
| 10 | Instant refund engine | `/refunds` |
| 11 | Live Garba map | `/live-map` |
| 12 | In-app SOS button | `/sos` |
| 13 | Smart multi-night pass | _consumer-app feature; no org dashboard page_ |
| 14 | Garba buddy matchmaking | `/buddy` |
| 15 | Pre-parking booking | `/parking` |
| 16 | Event map / floor plan | `/floor-plan` |
| 17 | Who's going (social proof) | `/social-proof` |
| 18 | Event stories / posts | `/stories` |
| 19 | Event groups + pre-event chats | `/chats` |
| 20 | Event onboarding (request → team approval → live) | `/events/onboarding` |
| — | Event detail (org board: sales, tiers, attendees, on-ground, content) | `/events/[id]` |
| 24 | Settlements (manual cheque payout to organizers) | `/payouts` |
| 25 | Real-time analytics console | `/analytics` |
| 26 | Pre-loaded event wallet | `/wallet` |
| 27 | Payment reconciliation engine | `/reconciliation` |
| 28 | Wheelchair + accessibility booking | `/accessibility` |
| 29 | Post-event photo gallery | `/gallery` |
| 31 | Verified attendee reviews | `/reviews` |
| — | Platform overview (KPIs) | `/` |
| — | Organizers (superadmin) | `/organizers` |
| — | Users & attendees (superadmin) | `/users` |
| — | All events | `/events` |

## Project structure

```
src/
  app/
    (dashboard)/        # route group wrapped by the shell (sidebar + topbar)
      layout.tsx        # RoleProvider + Shell
      page.tsx          # Overview
      <feature>/page.tsx
    layout.tsx          # root: Poppins font + theme
    globals.css         # Tailwind v4 theme tokens + brand gradient utilities
  components/
    ui.tsx              # Card, StatTile, Badge, DataTable, GradientButton, Progress…
    charts.tsx          # Recharts wrappers (Area / Line / Bar / Donut)
    shell.tsx           # responsive layout (desktop sidebar + mobile drawer)
    sidebar.tsx         # role-filtered grouped nav
    topbar.tsx          # search + role switcher + notifications
    role-context.tsx    # organizer / superadmin context
  lib/
    types.ts            # domain types (ported from the mobile apps)
    mock.ts             # deterministic mock dataset + formatters (₹ / compact)
    nav.ts              # navigation map (groups, routes, feature numbers, roles)
```

## Notes

- All mock data is **deterministic** (no `Math.random` / `Date.now` at module
  load) so SSR and client render match — pages prerender statically.
- Interactivity (approve/suspend, refund advance, SOS dispatch, pricing apply,
  voting, multi-night picker, swipe deck) is wired to local state to demonstrate
  the UX without a backend.
- Data is fixed around the **Navratri 2026** window (today = 2026-06-08).

> This is a front-end prototype. Wire `src/lib/mock.ts` to real services to go live.
