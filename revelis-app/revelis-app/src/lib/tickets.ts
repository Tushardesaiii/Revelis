// Shared ticket-availability formatting so the "how many left" copy reads the
// same everywhere it appears (pass selection, checkout, and the booked ticket).

export type AvailabilityTone = 'soldout' | 'low' | 'normal';

export interface AvailabilityInfo {
  /** Short label, e.g. "Sold out", "Only 6 left", "142 left". null when unknown. */
  text: string | null;
  /** Fuller label including capacity when known, e.g. "142 of 500 left". */
  detailedText: string | null;
  tone: AvailabilityTone;
}

const LOW_STOCK_THRESHOLD = 10;

/**
 * Build the availability copy for a ticket type. `available` is the remaining
 * count (total − sold − reserved); `total` is the ticket type's capacity.
 * Returns null text when availability is unknown (so callers can render nothing).
 */
export function ticketAvailability(available?: number | null, total?: number | null): AvailabilityInfo {
  if (available == null || !Number.isFinite(available)) {
    return { text: null, detailedText: null, tone: 'normal' };
  }
  const left = Math.max(0, Math.floor(available));
  const cap = total != null && Number.isFinite(total) ? Math.max(0, Math.floor(total)) : null;

  if (left <= 0) {
    return { text: 'Sold out', detailedText: 'Sold out', tone: 'soldout' };
  }

  const nOfM = cap && cap > 0 ? `${left.toLocaleString('en-IN')} of ${cap.toLocaleString('en-IN')} left` : null;

  if (left <= LOW_STOCK_THRESHOLD) {
    const text = `Only ${left} left`;
    return { text, detailedText: nOfM ?? text, tone: 'low' };
  }

  const text = `${left.toLocaleString('en-IN')} left`;
  return { text, detailedText: nOfM ?? `${left.toLocaleString('en-IN')} available`, tone: 'normal' };
}

/**
 * How many people one ticket admits, as buyer-facing copy. `entryCount` is the
 * organizer-set persons-per-ticket (Couple = 2, etc.). Returns e.g. "Admits 1
 * person" / "Admits 2 people". Falls back to a single admit when unknown.
 */
export function ticketPersonsLabel(entryCount?: number | null): string {
  const n = entryCount != null && Number.isFinite(entryCount) ? Math.max(1, Math.floor(entryCount)) : 1;
  return `Admits ${n} ${n === 1 ? 'person' : 'people'}`;
}
