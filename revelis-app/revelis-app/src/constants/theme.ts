import { TextStyle } from 'react-native';
import * as rs from '@/lib/responsive';

export const COLORS = {
  // Base backgrounds
  appBlack: '#000000',        // Absolute black
  deepSurface: '#05050A',     // Deep black shadow tone
  glassCard: '#0D0D14',       // Card surface
  stroke: '#1A1A2E',          // Default border
  brightStroke: '#2A2A40',    // Elevated border

  // Typography
  textPrimary: '#F5F2EE',     // Luxury ivory white
  textSecondary: '#9A9AA3',   // Muted silver grey
  mutedText: '#6D6D76',       // Smoky grey

  // Accent palette (left → right gradient order)
  neonPink: '#FF4FA3',        // Primary luxury accent
  hotPink: '#E34FAE',         // Rose magenta transition
  royalPurple: '#A35CFF',     // Electric violet mid-glow
  neonPurple: '#7A52FF',      // Secondary glow
  electricBlue: '#4B54FF',    // Deep indigo blue edge
  brightBlue: '#5E7CFF',      // Electric blue rim lighting
  lavender: '#C58CFF',        // Lavender glow / frosted highlight
  cyanGlow: '#C58CFF',        // alias
  violet: '#A35CFF',          // violet alias

  // Glow overlays
  softPinkGlow: 'rgba(255,79,163,0.55)',
  violetGlow: 'rgba(163,92,255,0.45)',
  whiteGlow: 'rgba(255,255,255,0.12)',

  // Card overlays
  glassBlack: 'rgba(5,5,10,0.75)',
  softBlurGrey: 'rgba(255,255,255,0.06)',

  // Status
  success: '#32E875',
  warning: '#FFB84D',
  danger: '#FF3B5F',

  transparent: 'transparent',
  white: '#FFFFFF',
  black: '#000000',
} as const;

export const GRADIENTS = {
  // Full 6-stop signature gradient (left → right)
  primaryCta: ['#FF4FA3', '#E34FAE', '#A35CFF', '#7A52FF', '#4B54FF', '#5E7CFF'] as const,
  // 4-stop for borders / glows
  neonBorder: ['#FF4FA3', '#A35CFF', '#4B54FF', '#5E7CFF'] as const,
  // AI / highlight glow
  aiGlow: ['#FF4FA3', '#A35CFF', '#7A52FF', '#4B54FF'] as const,
  // Soft lavender variation (top → bottom cards)
  lavenderFade: ['#C58CFF', '#A35CFF', '#7A52FF'] as const,
  // Safety / alert
  safetyGlow: ['#FF3B5F', '#FF4FA3', '#A35CFF'] as const,
} as const;

// Sweeping holographic shimmer band (the "Send OTP" effect): a mostly-dark border
// with a travelling pink → white-sheen → lavender → blue light streak. Used wherever
// we want the signature Revelis shimmer (CTA, stories ring, tab bar, logo ring).
export const HOLO_SHIMMER = [
  'rgba(10,10,15,0)',
  'rgba(120,80,170,0.45)',
  '#FF8FC4', // pink
  '#FFFFFF', // bright white chrome highlight
  '#C58CFF', // lavender
  '#7FA8FF', // blue
  'rgba(120,80,170,0.45)',
  'rgba(10,10,15,0)',
] as const;

type TypographyToken = Pick<TextStyle, 'fontSize' | 'fontWeight' | 'lineHeight' | 'fontFamily'>;

// 400 (Regular), 500 (Medium), 600 (SemiBold), 700 (Bold) are loaded in _layout.
export const FONTS = {
  regular: 'Poppins_400Regular',
  medium: 'Poppins_500Medium',
  semiBold: 'Poppins_600SemiBold',
  bold: 'Poppins_700Bold',
} as const;

// Type scales with `fs()` (gentle, factor 0.3) — headlines that track screen
// width too closely read as "zoomed". lineHeight scales with the same function
// as its fontSize so the ratio between them is preserved on every device;
// scaling them differently is what produces cramped or airy text.
export const TYPOGRAPHY: Record<string, TypographyToken> = {
  hero:        { fontFamily: FONTS.semiBold,  fontSize: rs.fs(52), fontWeight: '600', lineHeight: rs.fs(60) },
  sectionTitle:{ fontFamily: FONTS.semiBold,  fontSize: rs.fs(32), fontWeight: '600', lineHeight: rs.fs(40) },
  title:       { fontFamily: FONTS.semiBold,  fontSize: rs.fs(24), fontWeight: '600', lineHeight: rs.fs(32) },
  body:        { fontFamily: FONTS.regular,   fontSize: rs.fs(17), fontWeight: '400', lineHeight: rs.fs(24) },
  bodySmall:   { fontFamily: FONTS.regular,   fontSize: rs.fs(15), fontWeight: '400', lineHeight: rs.fs(22) },
  caption:     { fontFamily: FONTS.regular,   fontSize: rs.fs(13), fontWeight: '400', lineHeight: rs.fs(18) },
  cta:         { fontFamily: FONTS.semiBold,  fontSize: rs.fs(20), fontWeight: '600', lineHeight: rs.fs(28) },
  label:       { fontFamily: FONTS.medium,    fontSize: rs.fs(11), fontWeight: '500', lineHeight: rs.fs(16) },
} as const;

// Spacing scales with `ms()` (factor 0.5) — gutters should track screen width
// more than type does, so a wider phone genuinely gets more breathing room.
export const SPACING = {
  xs: rs.ms(4),
  sm: rs.ms(8),
  md: rs.ms(12),
  lg: rs.ms(16),
  xl: rs.ms(24),
  xxl: rs.ms(32),
  xxxl: rs.ms(40),
} as const;

export const RADIUS = {
  chip: rs.ms(18),
  button: rs.ms(28),
  card: rs.ms(24),
  sheet: rs.ms(32),
  // Not scaled: this is the "fully round" sentinel, not a measurement.
  // rs.ms(9999) would still be huge, but it would no longer be the obvious
  // magic number every RN developer recognises.
  full: 9999,
} as const;

export const EFFECTS = {
  glassFill: 'rgba(5,5,10,0.75)',
  softBlur: 'rgba(255,255,255,0.06)',
  borderOpacity: 0.35,
  glowOpacity: 0.45,
  overlayGradient: 'rgba(0,0,0,0.88)',
  blurIntensity: 28,
} as const;

export const HIT_SLOP = {
  top: 10,
  bottom: 10,
  left: 10,
  right: 10,
} as const;

const THEME = {
  COLORS,
  GRADIENTS,
  TYPOGRAPHY,
  SPACING,
  RADIUS,
  EFFECTS,
  HIT_SLOP,
} as const;

export default THEME;
