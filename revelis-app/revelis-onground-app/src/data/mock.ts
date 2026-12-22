import type { Gate, ScanResult, TierKey, Ticket, Venue } from './types';

export const VENUE: Venue = {
  name: 'Rangilo Garba Mahotsav',
  city: 'Ahmedabad',
  totalCapacity: 4200,
  currentNight: 3,
  totalNights: 9,
};

export const TIER_META: Record<TierKey, { label: string; short: string; color: string }> = {
  vip: { label: 'VIP Pass', short: 'VIP', color: '#FFD06B' },
  couple: { label: 'Couple Pass', short: 'Couple', color: '#FF4FA3' },
  family: { label: 'Family Pass', short: 'Family', color: '#A35CFF' },
  female: { label: 'Female Pass', short: 'Female', color: '#C58CFF' },
  stag: { label: 'Stag Pass', short: 'Stag', color: '#5E7CFF' },
  general: { label: 'General', short: 'GA', color: '#9A9AA3' },
};

/**
 * Initial gate state. `inside`/`totalIn`/`totalOut` are pre-seeded so the
 * occupancy dashboard reads like a live event a few hours in.
 */
export const INITIAL_GATES: Gate[] = [
  { id: 'g1', name: 'Gate 1 — Main', zone: 'North Entry', capacity: 1600, inside: 1180, totalIn: 1402, totalOut: 222, status: 'open' },
  { id: 'g2', name: 'Gate 2 — East', zone: 'East Entry', capacity: 1200, inside: 864, totalIn: 998, totalOut: 134, status: 'open' },
  { id: 'g3', name: 'Gate 3 — VIP', zone: 'VIP Lounge', capacity: 400, inside: 286, totalIn: 312, totalOut: 26, status: 'open' },
  { id: 'g4', name: 'Gate 4 — West', zone: 'West Entry', capacity: 1000, inside: 0, totalIn: 0, totalOut: 0, status: 'closed' },
];

const ALL_GATES = ['g1', 'g2', 'g3', 'g4'];

/**
 * Mock ticket database. Codes are short for easy manual entry during demos.
 * A spread of states/tiers so every scan outcome is reachable.
 */
export const INITIAL_TICKETS: Ticket[] = [
  { code: 'RVL-1001', holder: 'Aarav Patel', tier: 'vip', passType: 'season', validNights: [1, 2, 3, 4, 5, 6, 7, 8, 9], partySize: 1, allowedGates: ['g3'], status: 'valid' },
  { code: 'RVL-1002', holder: 'Diya & Karan Shah', tier: 'couple', passType: 'multinight', validNights: [3, 4, 5], partySize: 2, allowedGates: null, status: 'valid' },
  { code: 'RVL-1003', holder: 'Mehta Family', tier: 'family', passType: 'single', validNights: [3], partySize: 4, allowedGates: null, status: 'valid' },
  { code: 'RVL-1004', holder: 'Isha Desai', tier: 'female', passType: 'single', validNights: [3], partySize: 1, allowedGates: ['g1', 'g2'], status: 'inside' },
  { code: 'RVL-1005', holder: 'Rohan Joshi', tier: 'stag', passType: 'single', validNights: [3], partySize: 1, allowedGates: ['g1', 'g2'], status: 'stepped_out' },
  { code: 'RVL-1006', holder: 'Priya Nair', tier: 'general', passType: 'single', validNights: [3], partySize: 1, allowedGates: null, status: 'valid' },
  { code: 'RVL-1007', holder: 'Vivaan Trivedi', tier: 'vip', passType: 'multinight', validNights: [1, 2], partySize: 1, allowedGates: ['g3'], status: 'valid' }, // wrong night (expired for tonight)
  { code: 'RVL-1008', holder: 'Ananya Rao', tier: 'general', passType: 'single', validNights: [3], partySize: 1, allowedGates: null, status: 'revoked' }, // refunded
  { code: 'RVL-1009', holder: 'Kabir Singh', tier: 'couple', passType: 'single', validNights: [3], partySize: 2, allowedGates: null, status: 'inside' },
  { code: 'RVL-1010', holder: 'Saanvi Gupta', tier: 'family', passType: 'season', validNights: [1, 2, 3, 4, 5, 6, 7, 8, 9], partySize: 4, allowedGates: null, status: 'valid' },
  { code: 'RVL-1011', holder: 'Arjun Reddy', tier: 'stag', passType: 'single', validNights: [3], partySize: 1, allowedGates: ['g1', 'g2'], status: 'valid' },
  { code: 'RVL-1012', holder: 'Myra Kapoor', tier: 'female', passType: 'multinight', validNights: [3, 4], partySize: 1, allowedGates: null, status: 'stepped_out' },
];

/** A pseudo-random valid code (kept for tests / future simulate tooling). */
export function pickRandomCode(seed: number): string {
  return INITIAL_TICKETS[seed % INITIAL_TICKETS.length].code;
}

const byCode = (code: string): Ticket | undefined =>
  INITIAL_TICKETS.find((t) => t.code === code);

/**
 * Pre-seeded scan history so the Activity tab reads like a live shift the
 * moment the app opens. Entry-mode only (matching the gate flow), newest
 * first, with a realistic spread of admits, re-entries and refusals.
 *
 * `minsAgo` is resolved against the provided `now` so timestamps stay recent
 * across launches. Embedded tickets are display snapshots — the ticket detail
 * screen always reads the live record by code.
 */
const SEED: {
  outcome: ScanResult['outcome'];
  code: string;
  gateId: string;
  minsAgo: number;
  message: string;
}[] = [
  { outcome: 'admit', code: 'RVL-1002', gateId: 'g2', minsAgo: 1, message: 'Welcome in — enjoy the garba!' },
  { outcome: 'invalid', code: 'RVL-9090', gateId: 'g1', minsAgo: 3, message: 'Unknown code. Not a valid Revelis ticket.' },
  { outcome: 'admit', code: 'RVL-1003', gateId: 'g1', minsAgo: 6, message: 'Welcome in — enjoy the garba!' },
  { outcome: 'duplicate', code: 'RVL-1004', gateId: 'g2', minsAgo: 9, message: 'Already inside — this code is checked in.' },
  { outcome: 'readmit', code: 'RVL-1005', gateId: 'g1', minsAgo: 12, message: 'Re-entry confirmed — welcome back.' },
  { outcome: 'revoked', code: 'RVL-1008', gateId: 'g1', minsAgo: 16, message: 'Ticket refunded / blocked. Refuse entry.' },
  { outcome: 'admit', code: 'RVL-1011', gateId: 'g2', minsAgo: 19, message: 'Welcome in — enjoy the garba!' },
  { outcome: 'wrong_night', code: 'RVL-1007', gateId: 'g3', minsAgo: 24, message: 'Pass is not valid for tonight.' },
  { outcome: 'admit', code: 'RVL-1010', gateId: 'g1', minsAgo: 29, message: 'Welcome in — enjoy the garba!' },
];

const GRANTED_OUTCOMES: ScanResult['outcome'][] = ['admit', 'readmit', 'passout'];

export function buildInitialLog(now: number): ScanResult[] {
  return SEED.map((s, i) => {
    const ticket = byCode(s.code);
    const granted = GRANTED_OUTCOMES.includes(s.outcome);
    return {
      id: `seed-${i + 1}`,
      outcome: s.outcome,
      mode: 'entry',
      code: s.code,
      gateId: s.gateId,
      at: now - s.minsAgo * 60_000,
      ticket,
      headcount: granted ? ticket?.partySize ?? 0 : 0,
      granted,
      message: s.message,
    };
  });
}

export { ALL_GATES };
