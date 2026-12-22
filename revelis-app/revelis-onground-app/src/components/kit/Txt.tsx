import React from 'react';
import { Text, TextProps } from 'react-native';

import { COLORS, TYPOGRAPHY } from '@/theme';

type Variant = keyof typeof TYPOGRAPHY;

interface TxtProps extends TextProps {
  variant?: Variant;
  color?: string;
  center?: boolean;
}

/** Typography primitive bound to the Revelis type scale + Poppins. */
export function Txt({
  variant = 'body',
  color = COLORS.textPrimary,
  center,
  style,
  ...rest
}: TxtProps) {
  return (
    <Text
      style={[TYPOGRAPHY[variant], { color }, center && { textAlign: 'center' }, style]}
      {...rest}
    />
  );
}
