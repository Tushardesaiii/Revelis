import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import * as Haptics from 'expo-haptics';

import { COLORS, RADIUS, SPACING } from '@/theme';
import { Txt } from './Txt';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  color?: string;
}

interface SegmentedProps<T extends string> {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
}

/** Pill segmented control used for the scan-mode switch. */
export function Segmented<T extends string>({ options, value, onChange }: SegmentedProps<T>) {
  return (
    <View style={styles.wrap}>
      {options.map((opt) => {
        const active = opt.value === value;
        const accent = opt.color ?? COLORS.neonPink;
        return (
          <Pressable
            key={opt.value}
            onPress={() => {
              if (opt.value !== value) Haptics.selectionAsync().catch(() => {});
              onChange(opt.value);
            }}
            style={[
              styles.seg,
              active && { backgroundColor: accent + '24', borderColor: accent },
            ]}
          >
            <Txt
              variant="bodySmall"
              color={active ? COLORS.textPrimary : COLORS.textSecondary}
              numberOfLines={1}
              style={active && { fontFamily: 'Poppins_600SemiBold' }}
            >
              {opt.label}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    gap: SPACING.xs,
    backgroundColor: COLORS.deepSurface,
    borderRadius: RADIUS.full,
    padding: 4,
    borderWidth: 1,
    borderColor: COLORS.stroke,
  },
  seg: {
    flex: 1,
    // Allow the segment to shrink to an equal third instead of refusing to
    // shrink below its label width (RN default min-width: auto), which pushed
    // the whole control off-screen and clipped "Pass-out" / "Re-entry".
    minWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 4,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: 'transparent',
  },
});
