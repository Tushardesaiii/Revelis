import React from 'react';
import { View, Pressable, StyleSheet } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { COLORS, TYPOGRAPHY, SPACING, HIT_SLOP } from '@/constants/theme';
import * as rs from '@/lib/responsive';

interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  onSeeAll?: () => void;
  showSeeAll?: boolean;
}

const SectionHeader: React.FC<SectionHeaderProps> = ({
  title,
  subtitle,
  onSeeAll,
  showSeeAll = true,
}) => {
  return (
    <View style={styles.container}>
      <View style={styles.left}>
        <Text style={styles.title} accessibilityRole="header">{title}</Text>
        {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
      </View>
      {showSeeAll && onSeeAll && (
        <Pressable
          onPress={onSeeAll}
          hitSlop={HIT_SLOP}
          accessibilityRole="button"
          accessibilityLabel={`See all ${title}`}
          accessibilityHint={`Shows all items in ${title}`}
        >
          <Text style={styles.seeAll}>See all</Text>
        </Pressable>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.lg,
  },
  left: {
    flex: 1,
    marginRight: SPACING.md,
  },
  title: {
    ...TYPOGRAPHY.title,
    color: COLORS.textPrimary,
    fontWeight: '600',
  },
  subtitle: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    marginTop: rs.ms(2),
  },
  seeAll: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.neonPink,
    fontWeight: '500',
  },
});

export default SectionHeader;
