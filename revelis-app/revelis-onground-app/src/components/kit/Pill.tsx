import React from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';

import { COLORS, FONTS, RADIUS } from '@/theme';
import { Txt } from './Txt';

interface PillProps {
  label: string;
  color?: string;
  /** Tinted translucent background derived from `color`. */
  bg?: string;
  icon?: React.ReactNode;
  style?: ViewStyle;
  uppercase?: boolean;
}

/** Compact status chip (tier badges, gate state, scan modes). */
export function Pill({ label, color = COLORS.textSecondary, bg, icon, style, uppercase }: PillProps) {
  return (
    <View
      style={[
        styles.pill,
        { backgroundColor: bg ?? 'rgba(255,255,255,0.05)', borderColor: color + '55' },
        style,
      ]}
    >
      {icon}
      <Txt
        variant="label"
        color={color}
        style={[styles.text, uppercase && { letterSpacing: 0.8 }]}
      >
        {uppercase ? label.toUpperCase() : label}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  text: { fontFamily: FONTS.medium },
});
