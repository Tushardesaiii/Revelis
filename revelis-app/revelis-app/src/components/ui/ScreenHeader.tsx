import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Text } from '@/components/ui/AppText';
import GlassBackButton from '@/components/ui/GlassBackButton';
import { COLORS, TYPOGRAPHY, SPACING, FONTS } from '@/constants/theme';
import { HEADER_HEIGHT } from '@/constants/layout';
import * as rs from '@/lib/responsive';

interface ScreenHeaderProps {
  title: string;
  showBack?: boolean;
  onBack?: () => void;
  rightActions?: React.ReactNode;
  transparent?: boolean;
}

const ScreenHeader: React.FC<ScreenHeaderProps> = ({
  title,
  showBack = true,
  onBack,
  rightActions,
  transparent = false,
}) => {
  return (
    <View
      style={[
        styles.container,
        !transparent && styles.solidBg,
      ]}
    >
      <View style={styles.leftSlot}>
        {showBack && onBack && <GlassBackButton onPress={onBack} />}
      </View>
      <Text style={styles.title} numberOfLines={1} accessibilityRole="header">
        {title}
      </Text>
      <View style={styles.rightSlot}>
        {rightActions}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    height: HEADER_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.lg,
  },
  solidBg: {
    backgroundColor: COLORS.appBlack,
  },
  leftSlot: {
    width: rs.ms(40),
    alignItems: 'flex-start',
  },
  title: {
    flex: 1,
    textAlign: 'center',
    fontFamily: FONTS.semiBold,
    fontSize: rs.fs(19),
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  rightSlot: {
    width: rs.ms(40),
    alignItems: 'flex-end',
  },
});

export default ScreenHeader;
