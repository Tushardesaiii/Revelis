/** Domain model for the on-ground entry-operations app. */

export type TierKey = 'vip' | 'couple' | 'family' | 'female' | 'stag' | 'general';

export type PassType = 'single' | 'multinight' | 'season';

/**
 * Lifecycle of a single ticket at the gate.
 * - `valid`       — issued, never entered
 * - `inside`      — currently on the ground
 * - `stepped_out` — passed out, eligible for re-entry
 * - `revoked`     — refunded / blocked (must be refused)
 */
export type TicketStatus = 'valid' | 'inside' | 'stepped_out' | 'revoked';

export type ScanMode = 'entry' | 'passout' | 'reentry';

export interface Ticket {
  /** Scannable code (QR payload / NFC uid). */
  code: string;
  holder: string;
  tier: TierKey;
  passType: PassType;
  /** Nights this pass is valid for (1-indexed). Single passes hold one. */
  validNights: number[];
  /** Headcount the ticket admits (couple = 2, family = 4…). */
  partySize: number;
  /** Gate ids the ticket is allowed through; null = any gate. */
  allowedGates: string[] | null;
  status: TicketStatus;
}

export interface Gate {
  id: string;
  name: string;
  zone: string;
  capacity: number;
  /** Headcount currently inside via this gate. */
  inside: number;
  /** Cumulative admitted (incl. re-entries). */
  totalIn: number;
  /** Cumulative passed-out. */
  totalOut: number;
  status: 'open' | 'closed';
}

export interface Venue {
  name: string;
  city: string;
  totalCapacity: number;
  currentNight: number;
  totalNights: number;
}

export type ScanOutcome =
  | 'admit'
  | 'readmit'
  | 'passout'
  | 'duplicate'
  | 'not_out'
  | 'not_inside'
  | 'invalid'
  | 'wrong_night'
  | 'wrong_gate'
  | 'revoked';

export interface ScanResult {
  id: string;
  outcome: ScanOutcome;
  mode: ScanMode;
  code: string;
  gateId: string;
  /** ms timestamp (string-formatted at call sites since Date is restricted in some envs). */
  at: number;
  ticket?: Ticket;
  /** Headcount delta applied (e.g. +2 for a couple pass entering). */
  headcount: number;
  /** Whether the outcome admits/grants (vs. refuses). */
  granted: boolean;
  message: string;
}
