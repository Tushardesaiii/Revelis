# Revelis On-Ground

The **staff / gate-crew companion** to the Revelis consumer app. Built for the
people standing at the gate on a Navratri night — fast scanning, crowd safety,
and live occupancy at a glance.

It shares the consumer app's "luxury neon" identity (deep-black surfaces, ivory
text, the pink → purple → blue signature gradient, frosted-glass cards, Poppins)
so attendees and staff feel they're inside one product.

## Features (Entry & On-Ground Operations)

### 1. QR / NFC ticket scanning + gate management
- **Scan tab** — animated viewfinder with a live scan line. Use **Simulate scan**
  (cycles through the mock manifest) or punch in a code manually when the scanner
  is offline.
- Every scan is evaluated against tonight's policy and returns a full-screen
  verdict with haptics: **Admitted / Re-entry / Pass-out / Duplicate / Invalid /
  Wrong night / Wrong gate / Blocked (refunded)**.
- **Duplicate-scan prevention** — a ticket already `inside` is refused.
- **Gate restrictions** — VIP/zone passes are bounced at the wrong gate.
- **Multi-night & season passes** — a pass not valid for the current night is
  refused; party-size passes (couple/family) admit the right headcount.
- **Gates tab** — per-gate occupancy bars, total-in / total-out, open ↔ closed
  toggles, and one-tap "set as scanning gate". Scans are recorded against the
  active gate.

### 2. Re-entry / pass-out stamping
- A mode switch (**Entry · Pass-out · Re-entry**) on the scanner.
- **Pass-out** stamps an attendee as stepped-out and decrements occupancy.
- **Re-entry** re-admits only attendees with a pass-out on record.
- The **ticket detail** screen surfaces context-aware actions based on the
  ticket's current state (Admit / Stamp pass-out / Re-admit), plus eligibility
  checks.

### 3. Capacity / live occupancy counter
- **Occupancy tab** — a circular capacity gauge that shifts colour as the ground
  fills (healthy → filling fast → near-capacity), headroom remaining, live
  admitted/passed-out totals, and a per-gate breakdown.
- At ≥90% it prompts staff to pause fresh entries — the same signal that feeds the
  consumer app's "Who's going" social proof and the Navratri SOS crowd-density
  alerts.

### Activity log
- A running session log of every scan (granted + refused) with tallies; tap any
  row to open the ticket. **Reset** restores the seeded demo state.

## Architecture

```
src/
  theme.ts                 design tokens (ported from revelis-app)
  data/                    domain types + seeded mock venue / gates / tickets
  store/ground-store.tsx   context + reducer; pure evaluate() entry-policy engine
  components/kit/          UI kit — GlassCard, GradientButton, OccupancyRing,
                           ProgressBar, Segmented, Pill, StatTile, Icon, Screen, Txt
  components/GroundTabBar   floating neon glass tab bar
  app/
    _layout.tsx            root Stack + providers + Poppins fonts
    (tabs)/                index (Scan) · occupancy · gates · activity
    scan-result.tsx        full-screen verdict (transparent modal)
    gate-select.tsx        switch active gate (bottom-sheet modal)
    ticket/[code].tsx      ticket detail + context actions
```

The entry rules live in one pure function (`evaluate`) so the policy is easy to
read, test, and later wire to a real backend — the screens only render its result.

## Run

```bash
npm install
npm run ios      # or: npm run android / npm run web
```

Everything is mock-driven (no backend, no camera permission needed) so it runs in
Expo Go / a simulator out of the box. Scanning is simulated; swap `store.scan` and
the camera viewfinder for `expo-camera` + a real ticket API to go live.
