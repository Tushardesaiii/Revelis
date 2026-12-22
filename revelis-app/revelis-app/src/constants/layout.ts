import * as rs from '@/lib/responsive';
import { SCREEN_WIDTH, SCREEN_HEIGHT } from '@/lib/responsive';

export const SCREEN_PADDING = rs.ms(24);
export const GRID_COLUMNS = 4;
export const GUTTER = rs.ms(16);
/** Visible height of the floating tab-bar pill (must match AI_SIZE in (tabs)/_layout). */
export const TAB_BAR_PILL_HEIGHT = rs.ms(56);
/** Minimum bottom padding the bar reserves below itself (matches tabBarWrap). */
export const TAB_BAR_BOTTOM_GAP = rs.ms(12);
/**
 * Show/hide slide duration shared by the floating tab bar and the SOS button
 * so the two always move in exact lockstep and never visually cross/collide.
 */
export const TAB_BAR_ANIM_DURATION = 240;
/**
 * Exact space the floating tab bar occupies from the bottom of the screen,
 * given the device's bottom safe-area inset. Add `gap` for breathing room
 * between scroll content and the bar.
 */
export const tabBarSpace = (bottomInset: number, gap = 0) =>
  TAB_BAR_PILL_HEIGHT + Math.max(bottomInset, TAB_BAR_BOTTOM_GAP) + gap;

/** @deprecated static estimate — use tabBarSpace(insets.bottom, gap) for an exact value. */
export const TAB_BAR_HEIGHT = rs.ms(88);
export const HEADER_HEIGHT = rs.ms(56);
export const CARD_HEIGHT = rs.ms(200);
export const HERO_HEIGHT = rs.s(420);
export const BOTTOM_SHEET_HANDLE = rs.ms(32);

/** Usable content width after horizontal padding */
export const CONTENT_WIDTH = SCREEN_WIDTH - SCREEN_PADDING * 2;

/** Single grid column width accounting for gutters */
export const COLUMN_WIDTH =
  (CONTENT_WIDTH - GUTTER * (GRID_COLUMNS - 1)) / GRID_COLUMNS;

export { SCREEN_WIDTH, SCREEN_HEIGHT };

const LAYOUT = {
  SCREEN_WIDTH,
  SCREEN_HEIGHT,
  SCREEN_PADDING,
  GRID_COLUMNS,
  GUTTER,
  TAB_BAR_HEIGHT,
  HEADER_HEIGHT,
  CARD_HEIGHT,
  HERO_HEIGHT,
  BOTTOM_SHEET_HANDLE,
  CONTENT_WIDTH,
  COLUMN_WIDTH,
} as const;

export default LAYOUT;
