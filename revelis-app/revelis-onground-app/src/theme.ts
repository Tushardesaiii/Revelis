/**
 * Revelis On-Ground — design tokens.
 *
 * Mirrors the consumer `revelis-app` "luxury neon" identity (deep black
 * surfaces, ivory text, a pink → purple → blue signature gradient and
 * frosted-glass cards) so staff and attendees feel they're in one product.
 */
import { TextStyle } from 'react-native';

export const COLORS = {
  // Base backgrounds
  appBlack: '#000000',
  deepSurface: '#05050A',
  glassCard: '#0D0D14',
  elevated: '#12121C',
  stroke: '#1A1A2E',
  brightStroke: '#2A2A40',

  // Typography
  textPrimary: '#F5F2EE', // luxury ivory
  textSecondary: '#9A9AA3',
  mutedText: '#6D6D76',

  // Accent palette (left → right gradient order)
  neonPink: '#FF4FA3',
  hotPink: '#E34FAE',
  royalPurple: '#A35CFF',
  neonPurple: '#7A52FF',
  electricBlue: '#4B54FF',
  brightBlue: '#5E7CFF',
  lavender: '#C58CFF',

  // Glow overlays
  softPinkGlow: 'rgba(255,79,163,0.55)',
  violetGlow: 'rgba(163,92,255,0.45)',
  whiteGlow: 'rgba(255,255,255,0.12)',
  glassBlack: 'rgba(5,5,10,0.75)',
  softBlurGrey: 'rgba(255,255,255,0.06)',

  // Status
  success: '#32E875',
  successGlow: 'rgba(50,232,117,0.16)',
  warning: '#FFB84D',
  warningGlow: 'rgba(255,184,77,0.16)',
  danger: '#FF3B5F',
  dangerGlow: 'rgba(255,59,95,0.16)',
  info: '#5E7CFF',
  infoGlow: 'rgba(94,124,255,0.16)',

  transparent: 'transparent',
  white: '#FFFFFF',
  black: '#000000',
} as const;

export const GRADIENTS = {
  primaryCta: ['#FF4FA3', '#E34FAE', '#A35CFF', '#7A52FF', '#4B54FF', '#5E7CFF'] as const,
  neonBorder: ['#FF4FA3', '#A35CFF', '#4B54FF', '#5E7CFF'] as const,
  aiGlow: ['#FF4FA3', '#A35CFF', '#7A52FF', '#4B54FF'] as const,
  lavenderFade: ['#C58CFF', '#A35CFF', '#7A52FF'] as const,
  success: ['#32E875', '#19C463'] as const,
  danger: ['#FF3B5F', '#FF4FA3'] as const,
  warning: ['#FFD06B', '#FFB84D'] as const,
  // Restrained deep-black CTA edge, matching revelis primary buttons.
  primaryEdge: [
    'rgba(10,10,15,0)',
    'rgba(30,30,38,0.8)',
    'rgba(55,55,65,1)',
    'rgba(70,70,82,1)',
    'rgba(55,55,65,1)',
    'rgba(30,30,38,0.8)',
    'rgba(10,10,15,0)',
  ] as const,
} as const;

/**
 * Sweeping holographic shimmer band (the "Send OTP" effect): a mostly-dark
 * border with a travelling pink → white-sheen → lavender → blue light streak.
 * Used wherever we want the signature Revelis shimmer (CTA, cards, tab bar).
 * Mirrors `revelis-app`'s HOLO_SHIMMER exactly.
 */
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

export const FONTS = {
  regular: 'Poppins_400Regular',
  medium: 'Poppins_500Medium',
  semiBold: 'Poppins_600SemiBold',
} as const;

type TypographyToken = Pick<TextStyle, 'fontSize' | 'fontWeight' | 'lineHeight' | 'fontFamily'>;

export const TYPOGRAPHY: Record<string, TypographyToken> = {
  hero: { fontFamily: FONTS.semiBold, fontSize: 52, fontWeight: '600', lineHeight: 58 },
  display: { fontFamily: FONTS.semiBold, fontSize: 44, fontWeight: '600', lineHeight: 48 },
  sectionTitle: { fontFamily: FONTS.semiBold, fontSize: 25, fontWeight: '600', lineHeight: 32 },
  title: { fontFamily: FONTS.semiBold, fontSize: 24, fontWeight: '600', lineHeight: 32 },
  body: { fontFamily: FONTS.regular, fontSize: 16, fontWeight: '400', lineHeight: 24 },
  bodySemi: { fontFamily: FONTS.semiBold, fontSize: 16, fontWeight: '600', lineHeight: 24 },
  bodySmall: { fontFamily: FONTS.regular, fontSize: 14, fontWeight: '400', lineHeight: 20 },
  caption: { fontFamily: FONTS.regular, fontSize: 13, fontWeight: '400', lineHeight: 18 },
  cta: { fontFamily: FONTS.semiBold, fontSize: 17, fontWeight: '600', lineHeight: 24 },
  label: { fontFamily: FONTS.medium, fontSize: 11, fontWeight: '500', lineHeight: 16 },
} as const;

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 40,
} as const;

export const RADIUS = {
  chip: 18,
  button: 28,
  card: 24,
  sheet: 32,
  full: 9999,
} as const;

export const EFFECTS = {
  glassFill: 'rgba(13,13,20,0.92)',
  softBlur: 'rgba(255,255,255,0.06)',
  blurIntensity: 28,
} as const;

export const HIT_SLOP = { top: 10, bottom: 10, left: 10, right: 10 } as const;

const THEME = { COLORS, GRADIENTS, HOLO_SHIMMER, TYPOGRAPHY, FONTS, SPACING, RADIUS, EFFECTS, HIT_SLOP } as const;
export default THEME;
