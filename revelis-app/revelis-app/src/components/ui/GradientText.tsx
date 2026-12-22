import React from 'react';
import { TextStyle, StyleSheet } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { COLORS, TYPOGRAPHY } from '@/constants/theme';

// TODO: Implement true gradient text with MaskedView + LinearGradient
// when @react-native-masked-view is added. Current: solid neonPink fallback.

interface GradientTextProps {
  text: string;
  colors?: string[];
  style?: TextStyle;
}

const GradientText: React.FC<GradientTextProps> = ({
  text,
  colors: _colors,
  style,
}) => {
  return (
    <Text style={[styles.text, style]}>
      {text}
    </Text>
  );
};

const styles = StyleSheet.create({
  text: {
    color: COLORS.neonPink,
    ...TYPOGRAPHY.title,
  },
});

export default GradientText;
