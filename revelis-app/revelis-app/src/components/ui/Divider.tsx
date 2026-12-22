import React from 'react';
import { View, StyleSheet } from 'react-native';
import { COLORS, SPACING } from '@/constants/theme';
import * as rs from '@/lib/responsive';

interface DividerProps {
  color?: string;
  spacing?: number;
}

const Divider: React.FC<DividerProps> = ({
  color = COLORS.stroke,
  spacing = SPACING.lg,
}) => {
  return (
    <View
      style={[
        styles.line,
        {
          backgroundColor: color,
          marginVertical: spacing,
        },
      ]}
    />
  );
};

const styles = StyleSheet.create({
  line: {
    height: rs.ms(1),
    width: '100%',
  },
});

export default Divider;
