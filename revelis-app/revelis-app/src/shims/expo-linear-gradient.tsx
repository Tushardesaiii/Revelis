/**
 * expo-linear-gradient shim using react-native-svg.
 * Replaces the native expo module (broken on RN 0.79 + expo 54)
 * with a real SVG gradient — full visual parity, no native rebuild needed.
 */
import React from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient as SvgGradient, Stop, Rect } from 'react-native-svg';

interface Props {
  colors: readonly (string | number)[];
  start?: { x: number; y: number };
  end?: { x: number; y: number };
  locations?: readonly number[];
  style?: ViewStyle | ViewStyle[] | any;
  children?: React.ReactNode;
  [key: string]: any;
}

let _id = 0;

function parseColor(color: string): { stopColor: string; stopOpacity: number } {
  if (color === 'transparent') {
    return { stopColor: '#000000', stopOpacity: 0 };
  }
  // rgba(r, g, b, a)
  const rgba = color.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)$/);
  if (rgba) {
    const [, r, g, b, a] = rgba;
    return {
      stopColor: `rgb(${r},${g},${b})`,
      stopOpacity: a !== undefined ? parseFloat(a) : 1,
    };
  }
  // hex with alpha: #RRGGBBAA
  if (/^#[0-9a-fA-F]{8}$/.test(color)) {
    const opacity = parseInt(color.slice(7, 9), 16) / 255;
    return { stopColor: color.slice(0, 7), stopOpacity: opacity };
  }
  return { stopColor: color, stopOpacity: 1 };
}

export function LinearGradient({
  colors,
  start = { x: 0, y: 0 },
  end = { x: 1, y: 0 },
  locations,
  style,
  children,
  ...rest
}: Props) {
  const id = React.useRef(`lg_${++_id}`).current;

  const stops = colors.map((color, i) => {
    const offset = locations
      ? locations[i]
      : i / Math.max(colors.length - 1, 1);
    const { stopColor, stopOpacity } = parseColor(
      typeof color === 'string' ? color : '#000',
    );
    return (
      <Stop
        key={i}
        offset={offset}
        stopColor={stopColor}
        stopOpacity={stopOpacity}
      />
    );
  });

  // Strip non-View props before spreading
  const { pointerEvents, ...viewRest } = rest as any;

  // A fixed 100×100 viewBox with preserveAspectRatio="none" maps exactly onto
  // the SVG viewport at any pixel size — the Rect always fills every edge, so
  // there are no sub-pixel gaps on rounded/ringed shapes.
  return (
    <View style={[style, styles.root]} pointerEvents={pointerEvents} {...viewRest}>
      <Svg
        style={StyleSheet.absoluteFill}
        width="100%"
        height="100%"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
      >
        <Defs>
          <SvgGradient
            id={id}
            x1={`${start.x * 100}%`}
            y1={`${start.y * 100}%`}
            x2={`${end.x * 100}%`}
            y2={`${end.y * 100}%`}
          >
            {stops}
          </SvgGradient>
        </Defs>
        <Rect x={0} y={0} width={100} height={100} fill={`url(#${id})`} />
      </Svg>
      {children}
    </View>
  );
}

export default LinearGradient;

const styles = StyleSheet.create({
  root: {
    overflow: 'hidden',
  },
});
