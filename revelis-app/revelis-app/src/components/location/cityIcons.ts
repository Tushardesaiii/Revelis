// Per-city icons for the grid. A generic pin on every tile made the grid feel
// fake/repetitive, so each known city gets a meaningful glyph and everything else
// rotates through a curated set (indexed, so neighbours never share an icon).
// Data-only, like POPULAR_CITIES in layout.ts — no UI or logic here.

import {
  Anchor,
  Building,
  Building2,
  Church,
  Compass,
  Gem,
  Landmark,
  Leaf,
  Mountain,
  Navigation,
  Ship,
  Sun,
  Trees,
  Waves,
  type LucideIcon,
} from 'lucide-react-native';

// Meaningful icon per city (matched case-insensitively on the city name).
const CITY_ICON_MAP: Record<string, LucideIcon> = {
  ahmedabad: Building2,
  vadodara: Landmark,
  surat: Gem,
  rajkot: Compass,
  gandhinagar: Building,
  bhavnagar: Ship,
  jamnagar: Waves,
  anand: Leaf,
  nadiad: Trees,
  bhuj: Mountain,
  dwarka: Church,
  somnath: Sun,
  mumbai: Anchor,
};

// Fallback rotation for any city without a dedicated icon. Indexed by grid
// position so two adjacent fallback cities can never land on the same glyph.
const ICON_ROTATION: LucideIcon[] = [
  Building2,
  Landmark,
  Compass,
  Gem,
  Waves,
  Mountain,
  Leaf,
  Church,
  Ship,
  Navigation,
];

/** Resolve the icon for a city — its dedicated glyph, else a rotated fallback. */
export function getCityIcon(name: string, index: number): LucideIcon {
  return CITY_ICON_MAP[name.trim().toLowerCase()] ?? ICON_ROTATION[index % ICON_ROTATION.length];
}
