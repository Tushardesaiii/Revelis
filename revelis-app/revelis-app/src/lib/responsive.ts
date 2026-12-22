// Responsive sizing — one scale for every dimension in the app.
//
// The design is drawn for a 390pt-wide iPhone. Every spacing, radius, icon and
// font size in `theme.ts` / `layout.ts` is a literal from that canvas. On a
// 360dp Android phone those literals are ~8% too big; on a 412dp Pixel they are
// ~5% too small. Nothing adapted, because nothing scaled.
//
// This wraps `react-native-size-matters` and re-bases it to our design width.
//
// ── Why re-base ────────────────────────────────────────────────────────────
// size-matters hardcodes a 350pt guideline (`guidelineBaseWidth`) and offers no
// way to configure it — the `extend` entry point reads it from `@env`, which
// needs react-native-dotenv and a babel change we don't want. Using its scale()
// as-is would treat our 390pt design as if it were drawn at 350pt and inflate
// every dimension ~11% on iPhone, redesigning iOS as a side effect of adding
// Android support.
//
// So we take its scale() and correct the baseline. The correction is exact:
//     scale_350(x) = short / 350 * x
//     scale_390(x) = short / 390 * x = scale_350(x) * (350 / 390)
//
// ── The property that matters ──────────────────────────────────────────────
// On a 390pt device every function here is the identity: ms(24) === 24. The
// iPhone the design was built on renders pixel-for-pixel as it does today, and
// only other screen widths move. That is what makes this safe to apply
// wholesale.

import { Dimensions, PixelRatio } from 'react-native';
import { scale as sizeMattersScale } from 'react-native-size-matters';

/** Width of the canvas the UI was designed on (iPhone 14/15 class). */
export const DESIGN_WIDTH = 390;

/** size-matters' own hardcoded guideline, which we correct away. */
const SIZE_MATTERS_BASE_WIDTH = 350;
const REBASE = SIZE_MATTERS_BASE_WIDTH / DESIGN_WIDTH;

/** Snap to a whole device pixel — avoids blurry 1px borders and hairlines. */
const round = (n: number): number => PixelRatio.roundToNearestPixel(n);

/**
 * Linear scale against the design width. Use for things that should track
 * screen width exactly: full-bleed images, hero heights, grid cells.
 *
 * Prefer `ms()` for most values — pure linear scaling is too aggressive for
 * spacing and type.
 */
export function s(size: number): number {
  return round(sizeMattersScale(size) * REBASE);
}

/**
 * Moderate scale — the default for spacing, radii, icons and component sizes.
 *
 * `factor` controls how much of the linear scale is applied (0 = no scaling,
 * 1 = fully linear). 0.5 means a 412dp Pixel gets roughly half the +5.6% that
 * pure scaling would give it. This is what stops UI from looking inflated on
 * large phones and cramped on small ones.
 */
export function ms(size: number, factor = 0.5): number {
  return round(size + (sizeMattersScale(size) * REBASE - size) * factor);
}

/**
 * Font scale — deliberately gentler than `ms()` (factor 0.3).
 *
 * Type is the most sensitive thing to over-scale: a headline that grows with
 * the screen reads as "zoomed", and body copy that shrinks becomes unreadable.
 * A light touch keeps the typographic hierarchy intact across devices.
 *
 * This is the *device* axis only. The user's OS font-size preference is a
 * separate multiplier applied by React Native at render time — see
 * `MAX_FONT_SCALE` and the shared `Text` component for how that is bounded.
 */
export function fs(size: number): number {
  return ms(size, 0.3);
}

/**
 * Ceiling on the OS font-size preference.
 *
 * Android's display/font-size settings go to 2.0x on stock and higher on some
 * OEM skins; iOS Dynamic Type reaches ~3.1x with accessibility sizes. This
 * layout has fixed-height bars, pill buttons and a hero at 52pt — unbounded
 * multiplication overflows them and clips text.
 *
 * 1.3 is a deliberate compromise: enough that the setting still visibly helps
 * anyone who needs larger text, bounded enough that no screen breaks. It is a
 * cap, not a disable — `allowFontScaling={false}` would ignore the preference
 * entirely and is an accessibility regression.
 */
export const MAX_FONT_SCALE = 1.3;

/** The OS font preference, clamped to `MAX_FONT_SCALE`. */
export function clampedFontScale(): number {
  return Math.min(PixelRatio.getFontScale(), MAX_FONT_SCALE);
}

// Portrait-locked (`app.json` orientation: "portrait", supportsTablet: false),
// so a module-level read is stable for the life of the process — there is no
// rotation to invalidate it. Revisit if the app ever unlocks orientation or
// ships to tablets/foldables, where these would need to come from
// `useWindowDimensions()` instead.
const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
export { SCREEN_WIDTH, SCREEN_HEIGHT };
