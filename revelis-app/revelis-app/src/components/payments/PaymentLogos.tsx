// Generic payment marks drawn with react-native-svg.
//
// Deliberately NO per-app brand logos live here. Hand-drawing Google Pay /
// PhonePe / Paytm / Slice marks produced approximations (PhonePe was the letters
// "Pe" in a purple box) that never quite matched the real thing and silently went
// stale whenever a brand refreshed. A payment screen is the worst place to show
// an almost-right logo.
//
// UPI app icons now come from the device itself — the installed app's own
// launcher icon, via the Razorpay SDK's `iconBase64` (see
// `lib/payments/razorpay.provider.ts`), rendered as an <Image> in
// PaymentMethods.tsx. That is always the genuine artwork and needs no assets.
//
// What's left here are network/category marks, not app brands.

import React from 'react';
import Svg, { Path, Rect, Circle, Text as SvgText } from 'react-native-svg';

interface LogoProps {
  size?: number;
}

const V = 48; // shared viewBox

/**
 * The UPI network mark. Used only as a placeholder when a device somehow gives
 * us no icon for an installed app, and on the "no UPI app found" state — it
 * stands for the rail itself, never for a particular company's app.
 */
export function LogoUpi({ size = 34 }: LogoProps) {
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${V} ${V}`}>
      <Rect width={V} height={V} rx={12} fill="#FFFFFF" />
      {/* The characteristic twin parallelograms. */}
      <Path d="M21 13 L27 13 L23 27 L17 27 Z" fill="#E97626" />
      <Path d="M27 13 L33 13 L29 27 L23 27 Z" fill="#0C8140" />
      <SvgText x={24} y={40} textAnchor="middle" fontSize={9} fontWeight="700" fill="#2B2B2B" fontFamily="sans-serif">
        UPI
      </SvgText>
    </Svg>
  );
}

/** Card networks — the interlocking circles that read as "pay by card". */
export function LogoCard({ size = 34 }: LogoProps) {
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${V} ${V}`}>
      <Rect width={V} height={V} rx={12} fill="#FFFFFF" />
      <Circle cx={20} cy={24} r={10} fill="#EB001B" />
      <Circle cx={28} cy={24} r={10} fill="#F79E1B" />
      {/* Overlap blend. */}
      <Path
        d="M24 16.2a10 10 0 0 1 0 15.6 10 10 0 0 1 0-15.6z"
        fill="#FF5F00"
      />
    </Svg>
  );
}
