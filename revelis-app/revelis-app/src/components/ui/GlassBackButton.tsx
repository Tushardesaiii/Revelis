import React from 'react';
import { Pressable, StyleSheet, ViewStyle } from 'react-native';
import { ArrowLeft, X } from 'lucide-react-native';
import * as haptics from '@/lib/haptics';
import { COLORS, EFFECTS, HIT_SLOP } from '@/constants/theme';
import * as rs from '@/lib/responsive';

interface GlassBackButtonProps {
  onPress: () => void;
  /** Render a close (X) glyph instead of the back arrow. */
  variant?: 'back' | 'close';
  size?: number;
  style?: ViewStyle;
  accessibilityLabel?: string;
}

/**
 * The 40×40 glass square nav button used across the onboarding flow
 * (welcome / login / vibe / city-select). Reused everywhere so every
 * screen header matches the reference aesthetic.
 */
const GlassBackButton: React.FC<GlassBackButtonProps> = ({
  onPress,
  variant = 'back',
  size = 40,
  style,
  accessibilityLabel,
}) => {
  const handlePress = () => {
    haptics.tap();
    onPress();
  };

  const Glyph = variant === 'close' ? X : ArrowLeft;

  return (
    <Pressable
      onPress={handlePress}
      hitSlop={HIT_SLOP}
      style={[styles.btn, { width: size, height: size }, style]}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? (variant === 'close' ? 'Close' : 'Go back')}
    >
      <Glyph size={rs.ms(20)} color={COLORS.textPrimary} strokeWidth={1.75} />
    </Pressable>
  );
};

const styles = StyleSheet.create({
  btn: {
    borderRadius: rs.ms(12),
    backgroundColor: EFFECTS.glassFill,
    borderWidth: 1,
    borderColor: COLORS.stroke,
    justifyContent: 'center',
    alignItems: 'center',
  },
});

export default GlassBackButton;
