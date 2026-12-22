import React from 'react';
import { Pressable, View, StyleSheet } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { LinearGradient } from 'expo-linear-gradient';
import * as haptics from '@/lib/haptics';
import { COLORS, TYPOGRAPHY, SPACING, RADIUS } from '@/constants/theme';
import * as rs from '@/lib/responsive';

// Grey shimmer border — matches the "Get Started" (OnboardingButton) ring.
const GET_STARTED_BORDER = [
  'rgba(10,10,15,0)',
  'rgba(30,30,38,0.8)',
  'rgba(55,55,65,1)',
  'rgba(70,70,82,1)',
  'rgba(55,55,65,1)',
  'rgba(30,30,38,0.8)',
  'rgba(10,10,15,0)',
] as const;

type ChipVariant = 'default' | 'glow' | 'outline';

interface ChipProps {
  label: string;
  isSelected?: boolean;
  onPress?: () => void;
  icon?: React.ReactNode;
  variant?: ChipVariant;
}

const Chip: React.FC<ChipProps> = ({
  label,
  isSelected = false,
  onPress,
  icon,
  variant = 'default',
}) => {
  const handlePress = () => {
    if (!onPress) return;
    haptics.tap();
    onPress();
  };

  const inner = (
    <View style={styles.contentRow}>
      {icon && <View style={styles.iconWrap}>{icon}</View>}
      <Text
        style={[
          styles.label,
          isSelected && styles.selectedLabel,
        ]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </View>
  );

  if (isSelected) {
    return (
      <Pressable
        onPress={handlePress}
        hitSlop={{ top: rs.ms(8), bottom: rs.ms(8) }}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ selected: true }}
      >
        <LinearGradient
          colors={[...GET_STARTED_BORDER]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.gradientBorder}
        >
          <View
            style={[
              styles.chip,
              styles.selectedChip,
              variant === 'glow' && styles.glowChip,
            ]}
          >
            {inner}
          </View>
        </LinearGradient>
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={handlePress}
      hitSlop={{ top: rs.ms(8), bottom: rs.ms(8) }}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: false }}
    >
      <View
        style={[
          styles.chip,
          styles.unselectedChip,
          variant === 'outline' && styles.outlineChip,
        ]}
      >
        {inner}
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  gradientBorder: {
    borderRadius: RADIUS.chip,
    padding: rs.ms(1),
  },
  chip: {
    minHeight: rs.ms(34),
    borderRadius: RADIUS.chip - 1,
    paddingHorizontal: SPACING.xl,
    justifyContent: 'center',
    alignItems: 'center',
  },
  selectedChip: {
    backgroundColor: '#0D0D0F',
  },
  glowChip: {
  },
  unselectedChip: {
    borderWidth: 1,
    borderColor: COLORS.stroke,
    backgroundColor: COLORS.transparent,
  },
  outlineChip: {
    borderColor: COLORS.brightStroke,
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconWrap: {
    marginRight: SPACING.xs,
  },
  label: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
  },
  selectedLabel: {
    color: COLORS.textPrimary,
    fontWeight: '500',
  },
});

export default Chip;
