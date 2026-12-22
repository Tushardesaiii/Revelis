import React from 'react';
import Svg, { Circle, Line, Path, Polyline, Rect } from 'react-native-svg';

import { COLORS } from '@/theme';

export type IconName =
  | 'qr'
  | 'check'
  | 'close'
  | 'arrowLeft'
  | 'arrowRight'
  | 'chevronRight'
  | 'users'
  | 'door'
  | 'activity'
  | 'clock'
  | 'refresh'
  | 'alert'
  | 'logIn'
  | 'logOut'
  | 'mapPin'
  | 'ticket'
  | 'sparkle'
  | 'gauge'
  | 'ban'
  | 'moon';

interface IconProps {
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
}

/** Minimal stroke icon set (Lucide-style) drawn with react-native-svg. */
export function Icon({ name, size = 22, color = COLORS.textPrimary, strokeWidth = 2 }: IconProps) {
  const p = {
    stroke: color,
    strokeWidth,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    fill: 'none' as const,
  };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {render(name, p, color)}
    </Svg>
  );
}

function render(name: IconName, p: object, color: string) {
  switch (name) {
    case 'qr':
      return (
        <>
          <Rect x="3" y="3" width="7" height="7" rx="1" {...p} />
          <Rect x="14" y="3" width="7" height="7" rx="1" {...p} />
          <Rect x="3" y="14" width="7" height="7" rx="1" {...p} />
          <Line x1="14" y1="14" x2="14" y2="17" {...p} />
          <Line x1="14" y1="21" x2="14" y2="21" {...p} />
          <Line x1="17" y1="14" x2="21" y2="14" {...p} />
          <Line x1="21" y1="17" x2="21" y2="21" {...p} />
          <Line x1="17" y1="21" x2="18" y2="21" {...p} />
        </>
      );
    case 'check':
      return <Polyline points="20 6 9 17 4 12" {...p} />;
    case 'close':
      return (
        <>
          <Line x1="18" y1="6" x2="6" y2="18" {...p} />
          <Line x1="6" y1="6" x2="18" y2="18" {...p} />
        </>
      );
    case 'arrowLeft':
      return (
        <>
          <Line x1="19" y1="12" x2="5" y2="12" {...p} />
          <Polyline points="12 19 5 12 12 5" {...p} />
        </>
      );
    case 'arrowRight':
      return (
        <>
          <Line x1="5" y1="12" x2="19" y2="12" {...p} />
          <Polyline points="12 5 19 12 12 19" {...p} />
        </>
      );
    case 'chevronRight':
      return <Polyline points="9 18 15 12 9 6" {...p} />;
    case 'users':
      return (
        <>
          <Path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" {...p} />
          <Circle cx="9" cy="7" r="4" {...p} />
          <Path d="M23 21v-2a4 4 0 0 0-3-3.87" {...p} />
          <Path d="M16 3.13a4 4 0 0 1 0 7.75" {...p} />
        </>
      );
    case 'door':
      return (
        <>
          <Path d="M3 21h18" {...p} />
          <Path d="M6 21V4a1 1 0 0 1 1-1h7a1 1 0 0 1 1 1v17" {...p} />
          <Circle cx="12" cy="12" r="0.8" fill={color} stroke={color} />
        </>
      );
    case 'activity':
      return <Polyline points="22 12 18 12 15 21 9 3 6 12 2 12" {...p} />;
    case 'clock':
      return (
        <>
          <Circle cx="12" cy="12" r="9" {...p} />
          <Polyline points="12 7 12 12 15 14" {...p} />
        </>
      );
    case 'refresh':
      return (
        <>
          <Polyline points="23 4 23 10 17 10" {...p} />
          <Path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" {...p} />
        </>
      );
    case 'alert':
      return (
        <>
          <Path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" {...p} />
          <Line x1="12" y1="9" x2="12" y2="13" {...p} />
          <Line x1="12" y1="17" x2="12" y2="17" {...p} />
        </>
      );
    case 'logIn':
      return (
        <>
          <Path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" {...p} />
          <Polyline points="10 17 15 12 10 7" {...p} />
          <Line x1="15" y1="12" x2="3" y2="12" {...p} />
        </>
      );
    case 'logOut':
      return (
        <>
          <Path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" {...p} />
          <Polyline points="16 17 21 12 16 7" {...p} />
          <Line x1="21" y1="12" x2="9" y2="12" {...p} />
        </>
      );
    case 'mapPin':
      return (
        <>
          <Path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" {...p} />
          <Circle cx="12" cy="10" r="3" {...p} />
        </>
      );
    case 'ticket':
      return (
        <>
          <Path d="M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v3a2 2 0 0 0 0 4v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-3a2 2 0 0 0 0-4z" {...p} />
          <Line x1="13" y1="5" x2="13" y2="19" strokeDasharray="2 2" {...p} />
        </>
      );
    case 'sparkle':
      return (
        <>
          <Path d="M12 3l1.8 4.9L18.7 9l-4.9 1.8L12 16l-1.8-4.9L5.3 9l4.9-1.8z" {...p} />
          <Path d="M19 14l.7 1.9 1.9.7-1.9.7-.7 1.9-.7-1.9-1.9-.7 1.9-.7z" {...p} />
        </>
      );
    case 'gauge':
      return (
        <>
          <Path d="M12 14l4-4" {...p} />
          <Path d="M3.34 19a10 10 0 1 1 17.32 0" {...p} />
        </>
      );
    case 'ban':
      return (
        <>
          <Circle cx="12" cy="12" r="9" {...p} />
          <Line x1="5.6" y1="5.6" x2="18.4" y2="18.4" {...p} />
        </>
      );
    case 'moon':
      return <Path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" {...p} />;
    default:
      return null;
  }
}
