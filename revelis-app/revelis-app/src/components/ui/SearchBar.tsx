import React from 'react';
import { View, Pressable, StyleSheet } from 'react-native';
import { TextInput } from '@/components/ui/AppText';
import { IconSearch, IconClose } from '@/components/icons';
import { COLORS, EFFECTS, SPACING, TYPOGRAPHY, HIT_SLOP } from '@/constants/theme';
import { stripLeadingSpace } from '@/lib/text';
import * as rs from '@/lib/responsive';

interface SearchBarProps {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  onSubmit?: () => void;
  onFocus?: () => void;
  onClear?: () => void;
}

const SearchBar: React.FC<SearchBarProps> = ({
  value,
  onChangeText,
  placeholder = 'Search events...',
  onSubmit,
  onFocus,
  onClear,
}) => {
  const handleClear = () => {
    onChangeText('');
    onClear?.();
  };

  return (
    <View style={styles.container} accessibilityRole="search">
      <View style={styles.searchIcon}>
        <IconSearch size={rs.ms(18)} color={COLORS.mutedText} />
      </View>
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={(t) => onChangeText(stripLeadingSpace(t))}
        placeholder={placeholder}
        placeholderTextColor={COLORS.mutedText}
        returnKeyType="search"
        onSubmitEditing={onSubmit}
        onFocus={onFocus}
        selectionColor={COLORS.neonPink}
        autoCorrect={false}
        accessibilityLabel={placeholder}
        accessibilityRole="search"
      />
      {value.length > 0 && (
        <Pressable
          onPress={handleClear}
          hitSlop={HIT_SLOP}
          style={styles.clearButton}
          accessibilityRole="button"
          accessibilityLabel="Clear search"
        >
          <IconClose size={rs.ms(18)} color={COLORS.mutedText} />
        </Pressable>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    height: rs.ms(52),
    borderRadius: rs.ms(14),
    backgroundColor: '#0D0D0F',
    borderWidth: 1,
    borderColor: 'rgba(70,70,82,1)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: rs.ms(14),
    paddingTop: rs.ms(2),
  },
  searchIcon: {
    marginRight: SPACING.sm,
    top: rs.ms(-2),
  },
  input: {
    flex: 1,
    fontFamily: TYPOGRAPHY.bodySmall.fontFamily,
    fontSize: TYPOGRAPHY.bodySmall.fontSize,
    fontWeight: TYPOGRAPHY.bodySmall.fontWeight,
    color: COLORS.textPrimary,
    paddingTop: 0,
    paddingBottom: 0,
    paddingVertical: 0,
    textAlignVertical: 'center',
  },
  clearButton: {
    marginLeft: SPACING.sm,
    minWidth: rs.ms(44),
    minHeight: rs.ms(44),
    justifyContent: 'center',
    alignItems: 'center',
  },
});

export default SearchBar;
