import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { COLORS } from '@/constants/theme';
import * as rs from '@/lib/responsive';

type BadgeVariant = 'danger' | 'success' | 'warning' | 'info';

interface BadgeProps {
  count: number;
  variant?: BadgeVariant;
  size?: number;
}

const VARIANT_COLORS: Record<BadgeVariant, string> = {
  danger: COLORS.danger,
  success: COLORS.success,
  warning: COLORS.warning,
  info: COLORS.electricBlue,
};

const Badge: React.FC<BadgeProps> = ({
  count,
  variant = 'danger',
  size = 20,
}) => {
  const color = VARIANT_COLORS[variant];
  const minWidth = count > 9 ? size + 8 : size;
  const fontSize = size * 0.55;

  return (
    <View
      style={[
        styles.badge,
        {
          backgroundColor: color,
          minWidth,
          height: size,
          borderRadius: size / 2,
        },
      ]}
    >
      <Text style={[styles.text, { fontSize }]}>
        {count > 99 ? '99+' : count}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: rs.ms(4),
  },
  text: {
    color: COLORS.white,
    fontWeight: '700',
    textAlign: 'center',
  },
});

export default Badge;
