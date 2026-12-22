/**
 * One-shot celebration token for the booking-confirmed confetti.
 *
 * The confetti must fire exactly once — at the moment a booking is created —
 * and never again when the same ticket is opened later from My Tickets. A
 * navigation param can't express that: params survive re-renders, remounts and
 * back-navigation, so a `celebrate=1` in the URL fires the cannon every time
 * that screen is shown.
 *
 * Instead the payment flow ARMS a token just before it navigates, and the
 * confirmation screen CONSUMES it on mount. Consuming clears it, so any later
 * visit — from My Tickets, from a remount, from a re-render — finds nothing to
 * celebrate. In-memory on purpose: a token must never outlive the app session
 * that earned it.
 */

let armedFor: string | null = null;

/** Call right before navigating to the confirmation screen after a new booking. */
export const armCelebration = (bookingId?: string): void => {
  armedFor = bookingId && bookingId.length > 0 ? bookingId : '*';
};

/**
 * Returns true at most once per `armCelebration`, and only for the booking it
 * was armed for. Always clears the token, so a mismatched booking can't leave a
 * stale one behind to misfire later.
 */
export const consumeCelebration = (bookingId?: string): boolean => {
  if (armedFor === null) return false;
  const matches = armedFor === '*' || !bookingId || armedFor === bookingId;
  armedFor = null;
  return matches;
};
