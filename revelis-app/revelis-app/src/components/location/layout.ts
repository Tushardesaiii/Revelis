// Single source of layout truth for the city-selection screen. Every size, gap,
// radius and colour lives here so the UI stays pixel-consistent and there are no
// magic numbers scattered across the components. 8-point spacing throughout.

import { Dimensions } from 'react-native';
import { FONTS } from '@/constants/theme';

export const NUM_COLUMNS = 3;
export const SCREEN_PADDING = 20; // horizontal gutter
export const CARD_GAP = 12; // space between cards (both axes)

// Card width is derived from the screen so all three columns are equal and the
// row fills the content area exactly — never driven by text length.
const SCREEN_WIDTH = Dimensions.get('window').width;
export const CARD_WIDTH = Math.floor(
  (SCREEN_WIDTH - SCREEN_PADDING * 2 - CARD_GAP * (NUM_COLUMNS - 1)) / NUM_COLUMNS,
);
export const CARD_HEIGHT = 120;
export const ROW_HEIGHT = CARD_HEIGHT + CARD_GAP; // for getItemLayout

export const CARD_RADIUS = 18;
export const CARD_PADDING = 14;
export const ICON_CIRCLE = 44;
export const ICON_SIZE = 24;

export const SEARCH_HEIGHT = 56;
export const SEARCH_RADIUS = 18;
export const CONTAINER_RADIUS = 18;

// Dark theme palette for this screen (as specified).
export const PALETTE = {
  background: '#050505',
  card: '#111111',
  cardSelected: '#1A1A1A',
  border: '#2A2A2A',
  accent: '#FF4D94',
  accentSoft: 'rgba(255, 77, 148, 0.14)',
  badgeText: '#0A0A0A',
  iconBg: 'rgba(255, 255, 255, 0.06)',
  text: '#FFFFFF',
  textSecondary: '#9B9B9B',
} as const;

export const FONT = FONTS;

// The curated "Popular Cities" shown before the user searches (Gujarat-heavy,
// then the biggest metros). Kept here so the grid has no inline data.
export const POPULAR_CITIES: Array<{ name: string; state: string }> = [
  { name: 'Ahmedabad', state: 'Gujarat' },
  { name: 'Vadodara', state: 'Gujarat' },
  { name: 'Surat', state: 'Gujarat' },
  { name: 'Rajkot', state: 'Gujarat' },
  { name: 'Gandhinagar', state: 'Gujarat' },
  { name: 'Bhavnagar', state: 'Gujarat' },
  { name: 'Jamnagar', state: 'Gujarat' },
  { name: 'Anand', state: 'Gujarat' },
  { name: 'Nadiad', state: 'Gujarat' },
  { name: 'Bhuj', state: 'Gujarat' },
  { name: 'Dwarka', state: 'Gujarat' },
  { name: 'Somnath', state: 'Gujarat' },
  { name: 'Mumbai', state: 'Maharashtra' },
  { name: 'Delhi', state: 'Delhi' },
  { name: 'Bengaluru', state: 'Karnataka' },
  { name: 'Pune', state: 'Maharashtra' },
  { name: 'Hyderabad', state: 'Telangana' },
  { name: 'Jaipur', state: 'Rajasthan' },
];
