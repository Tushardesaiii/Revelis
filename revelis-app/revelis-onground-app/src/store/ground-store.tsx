import React, { createContext, useContext, useMemo, useReducer } from 'react';

import { buildInitialLog, INITIAL_GATES, INITIAL_TICKETS, TIER_META, VENUE } from '@/data/mock';
import type {
  Gate,
  ScanMode,
  ScanOutcome,
  ScanResult,
  Ticket,
  TicketStatus,
  Venue,
} from '@/data/types';

interface State {
  venue: Venue;
  gates: Gate[];
  tickets: Ticket[];
  activeGateId: string;
  mode: ScanMode;
  log: ScanResult[];
  lastResult: ScanResult | null;
  seq: number;
}

type Action =
  | { type: 'SCAN'; code: string; mode?: ScanMode }
  | { type: 'SET_MODE'; mode: ScanMode }
  | { type: 'SET_ACTIVE_GATE'; gateId: string }
  | { type: 'TOGGLE_GATE'; gateId: string }
  | { type: 'ADD_GATE'; name: string; zone: string; capacity: number }
  | { type: 'CLEAR_RESULT' }
  | { type: 'RESET' };

function initState(): State {
  return {
    venue: VENUE,
    gates: INITIAL_GATES.map((g) => ({ ...g })),
    tickets: INITIAL_TICKETS.map((t) => ({ ...t })),
    activeGateId: 'g1',
    mode: 'entry',
    log: buildInitialLog(Date.now()),
    lastResult: null,
    seq: 1,
  };
}

const OUTCOME_MESSAGE: Record<ScanOutcome, string> = {
  admit: 'Welcome in — enjoy the garba!',
  readmit: 'Re-entry confirmed — welcome back.',
  passout: 'Pass-out stamped. Show this code to re-enter.',
  duplicate: 'Already inside — this code is checked in.',
  not_out: 'No pass-out on record. Use the Entry lane.',
  not_inside: 'Not checked in — nothing to stamp.',
  invalid: 'Unknown code. Not a valid Revelis ticket.',
  wrong_night: 'Pass is not valid for tonight.',
  wrong_gate: 'Wrong gate for this pass.',
  revoked: 'Ticket refunded / blocked. Refuse entry.',
};

const GRANTED: ScanOutcome[] = ['admit', 'readmit', 'passout'];

interface Eval {
  outcome: ScanOutcome;
  message: string;
}

/** Pure entry-policy engine — decides the outcome without mutating state. */
function evaluate(
  ticket: Ticket | undefined,
  mode: ScanMode,
  gate: Gate,
  venue: Venue,
): Eval {
  const msg = (o: ScanOutcome): Eval => ({ outcome: o, message: OUTCOME_MESSAGE[o] });

  if (!ticket) return msg('invalid');
  if (ticket.status === 'revoked') return msg('revoked');

  if (mode === 'passout') {
    // Leaving is always permitted — only check the ticket is actually inside.
    if (ticket.status === 'inside') return msg('passout');
    return msg('not_inside');
  }

  // entry + reentry share validity checks
  if (!ticket.validNights.includes(venue.currentNight)) return msg('wrong_night');
  if (ticket.allowedGates && !ticket.allowedGates.includes(gate.id)) return msg('wrong_gate');

  if (mode === 'reentry') {
    if (ticket.status === 'stepped_out') return msg('readmit');
    if (ticket.status === 'inside') return msg('duplicate');
    return msg('not_out');
  }

  // entry
  if (ticket.status === 'inside') return msg('duplicate');
  if (ticket.status === 'stepped_out') return msg('readmit');
  return msg('admit');
}

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'SET_MODE':
      return { ...state, mode: action.mode };
    case 'SET_ACTIVE_GATE':
      return { ...state, activeGateId: action.gateId };
    case 'TOGGLE_GATE':
      return {
        ...state,
        gates: state.gates.map((g) =>
          g.id === action.gateId
            ? { ...g, status: g.status === 'open' ? 'closed' : 'open' }
            : g,
        ),
      };
    case 'ADD_GATE': {
      // Unique id from the highest existing numeric suffix (g1, g2, …).
      const maxNum = state.gates.reduce((m, g) => {
        const n = parseInt(g.id.replace(/\D/g, ''), 10);
        return Number.isNaN(n) ? m : Math.max(m, n);
      }, 0);
      const newGate: Gate = {
        id: `g${maxNum + 1}`,
        name: action.name.trim(),
        zone: action.zone.trim() || 'Main zone',
        capacity: action.capacity,
        inside: 0,
        totalIn: 0,
        totalOut: 0,
        status: 'open',
      };
      return { ...state, gates: [...state.gates, newGate] };
    }
    case 'CLEAR_RESULT':
      return { ...state, lastResult: null };
    case 'RESET':
      return initState();
    case 'SCAN': {
      const code = action.code.trim().toUpperCase();
      const mode = action.mode ?? state.mode;
      const gate = state.gates.find((g) => g.id === state.activeGateId)!;
      const ticket = state.tickets.find((t) => t.code === code);
      const { outcome, message } = evaluate(ticket, mode, gate, state.venue);
      const granted = GRANTED.includes(outcome);
      const headcount = ticket?.partySize ?? 0;

      let tickets = state.tickets;
      let gates = state.gates;

      if (granted && ticket) {
        const nextStatus: TicketStatus = outcome === 'passout' ? 'stepped_out' : 'inside';
        tickets = state.tickets.map((t) =>
          t.code === ticket.code ? { ...t, status: nextStatus } : t,
        );
        gates = state.gates.map((g) => {
          if (g.id !== gate.id) return g;
          if (outcome === 'passout') {
            return {
              ...g,
              inside: Math.max(0, g.inside - headcount),
              totalOut: g.totalOut + headcount,
            };
          }
          return { ...g, inside: g.inside + headcount, totalIn: g.totalIn + headcount };
        });
      }

      const result: ScanResult = {
        id: `s${state.seq}`,
        outcome,
        mode,
        code,
        gateId: gate.id,
        at: Date.now(),
        ticket,
        headcount: granted ? headcount : 0,
        granted,
        message,
      };

      return {
        ...state,
        tickets,
        gates,
        lastResult: result,
        log: [result, ...state.log].slice(0, 60),
        seq: state.seq + 1,
      };
    }
    default:
      return state;
  }
}

interface Derived {
  activeGate: Gate;
  totalInside: number;
  occupancyPct: number;
  admittedToday: number;
  passedOutToday: number;
  refusedCount: number;
}

interface Store extends State, Derived {
  scan: (code: string, mode?: ScanMode) => ScanResult;
  setMode: (mode: ScanMode) => void;
  setActiveGate: (gateId: string) => void;
  toggleGate: (gateId: string) => void;
  addGate: (name: string, zone: string, capacity: number) => void;
  clearResult: () => void;
  reset: () => void;
  lookup: (code: string) => Ticket | undefined;
}

const Ctx = createContext<Store | null>(null);

export function GroundStoreProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, initState);

  const value = useMemo<Store>(() => {
    const activeGate = state.gates.find((g) => g.id === state.activeGateId)!;
    const totalInside = state.gates.reduce((s, g) => s + g.inside, 0);
    const admittedToday = state.gates.reduce((s, g) => s + g.totalIn, 0);
    const passedOutToday = state.gates.reduce((s, g) => s + g.totalOut, 0);
    const refusedCount = state.log.filter((r) => !r.granted).length;
    const occupancyPct =
      state.venue.totalCapacity > 0
        ? Math.min(100, Math.round((totalInside / state.venue.totalCapacity) * 100))
        : 0;

    return {
      ...state,
      activeGate,
      totalInside,
      occupancyPct,
      admittedToday,
      passedOutToday,
      refusedCount,
      scan: (code: string, mode?: ScanMode) => {
        dispatch({ type: 'SCAN', code, mode });
        // Recompute the result synchronously for the caller (navigation).
        const useMode = mode ?? state.mode;
        const gate = state.gates.find((g) => g.id === state.activeGateId)!;
        const upper = code.trim().toUpperCase();
        const ticket = state.tickets.find((t) => t.code === upper);
        const { outcome, message } = evaluate(ticket, useMode, gate, state.venue);
        const granted = GRANTED.includes(outcome);
        return {
          id: `s${state.seq}`,
          outcome,
          mode: useMode,
          code: upper,
          gateId: gate.id,
          at: Date.now(),
          ticket,
          headcount: granted ? ticket?.partySize ?? 0 : 0,
          granted,
          message,
        };
      },
      setMode: (mode) => dispatch({ type: 'SET_MODE', mode }),
      setActiveGate: (gateId) => dispatch({ type: 'SET_ACTIVE_GATE', gateId }),
      toggleGate: (gateId) => dispatch({ type: 'TOGGLE_GATE', gateId }),
      addGate: (name, zone, capacity) => dispatch({ type: 'ADD_GATE', name, zone, capacity }),
      clearResult: () => dispatch({ type: 'CLEAR_RESULT' }),
      reset: () => dispatch({ type: 'RESET' }),
      lookup: (code) => state.tickets.find((t) => t.code === code.trim().toUpperCase()),
    };
  }, [state]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useGround(): Store {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useGround must be used within GroundStoreProvider');
  return ctx;
}

export { TIER_META };
