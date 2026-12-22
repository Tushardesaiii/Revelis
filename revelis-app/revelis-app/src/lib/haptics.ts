// The app's haptic vocabulary — one place, four verbs.
//
// Before this existed, 198 call sites reached for `expo-haptics` directly and
// picked their own strength: 95 Light, 49 Medium, 6 Heavy, 5 selection. The same
// kind of control buzzed differently depending on which screen you were on, and
// buttons that fire a haptic internally (GradientButton, OnboardingButton, …)
// were often handed an onPress that fired a second one — a literal double buzz
// on a single tap, including on "Get Started" itself.
//
// The rule now:
//   - Every tap/press/select uses `tap()` — Medium impact, the "Get Started" feel.
//   - Outcome feedback keeps iOS's distinct notification patterns, because
//     "it worked" and "it failed" must not feel identical.
//
// Import this instead of `expo-haptics`. Changing the app's tap feel is a
// one-line edit here.

import * as Haptics from 'expo-haptics';

/**
 * The single tap haptic for the entire app — every button, chip, card, toggle,
 * tab and selection. Matches the "Get Started" button (`ImpactFeedbackStyle.Medium`).
 *
 * NOTE: the shared button components already call this internally. If you are
 * passing an `onPress` to GradientButton / OnboardingButton / GlassBackButton /
 * Chip / EventCard / SosButton, do NOT call `tap()` in your handler — the
 * component fires it for you, and calling it again double-buzzes.
 */
export function tap(): void {
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
}

/** An action completed successfully (payment captured, booking confirmed). */
export function success(): void {
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
}

/** A caution or a destructive/irreversible step (SOS armed, refund started). */
export function warning(): void {
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
}

/** An action failed (payment declined, validation rejected). */
export function error(): void {
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
}
