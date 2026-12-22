import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { COLORS, TYPOGRAPHY, SPACING } from '@/constants/theme';
import * as rs from '@/lib/responsive';

type BadgeSize = 'sm' | 'md' | 'lg';

interface MatchBadgeProps {
  score: number;
  size?: BadgeSize;
}

const getScoreColor = (score: number): string => {
  if (score > 90) return COLORS.neonPink;
  if (score > 75) return COLORS.royalPurple;
  if (score >= 50) return COLORS.electricBlue;
  return COLORS.mutedText;
};

const SIZE_CONFIG: Record<BadgeSize, { height: number; paddingH: number; fontSize: number }> = {
  sm: { height: rs.ms(22), paddingH: SPACING.sm, fontSize: rs.fs(11) },
  md: { height: rs.ms(26), paddingH: SPACING.md, fontSize: rs.fs(13) },
  lg: { height: rs.ms(32), paddingH: SPACING.lg, fontSize: rs.fs(15) },
};

const MatchBadge: React.FC<MatchBadgeProps> = ({ score, size = 'md' }) => {
  const color = getScoreColor(score);
  const config = SIZE_CONFIG[size];

  return (
    <View
      style={[
        styles.badge,
        {
          height: config.height,
          paddingHorizontal: config.paddingH,
          backgroundColor: `${color}26`,
          borderRadius: config.height / 2,
        },
      ]}
      accessible
      accessibilityLabel={`${score} percent match`}
      accessibilityRole="text"
    >
      <Text
        style={[
          styles.label,
          { color, fontSize: config.fontSize },
        ]}
      >
        {score}% Match
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    justifyContent: 'center',
    alignItems: 'center',
  },
  label: {
    fontWeight: '600',
  },
});

export default MatchBadge;
