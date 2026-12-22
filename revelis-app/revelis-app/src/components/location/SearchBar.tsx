import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { TextInput } from '@/components/ui/AppText';
import { Search, X } from 'lucide-react-native';
import { stripLeadingSpace } from '@/lib/text';
import { FONT, PALETTE, SEARCH_HEIGHT, SEARCH_RADIUS } from './layout';
import * as rs from '@/lib/responsive';

export interface SearchBarProps {
  value: string;
  onChangeText: (text: string) => void;
  onClear: () => void;
}

function SearchBarComponent({ value, onChangeText, onClear }: SearchBarProps) {
  return (
    <View style={styles.wrap}>
      <Search size={rs.ms(20)} color={PALETTE.textSecondary} strokeWidth={2} />
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={(t) => onChangeText(stripLeadingSpace(t))}
        placeholder="Search for your city"
        placeholderTextColor={PALETTE.textSecondary}
        autoCorrect={false}
        autoCapitalize="words"
        returnKeyType="search"
        selectionColor={PALETTE.accent}
      />
      {value.length > 0 && (
        <Pressable onPress={onClear} hitSlop={12} style={styles.clear} accessibilityLabel="Clear search">
          <X size={rs.ms(14)} color={PALETTE.text} strokeWidth={2.5} />
        </Pressable>
      )}
    </View>
  );
}

export const SearchBar = React.memo(SearchBarComponent);

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs.ms(10),
    height: SEARCH_HEIGHT,
    borderRadius: SEARCH_RADIUS,
    paddingHorizontal: rs.ms(16),
    backgroundColor: PALETTE.card,
    borderWidth: 1,
    borderColor: PALETTE.border,
  },
  input: {
    flex: 1,
    fontFamily: FONT.medium,
    fontSize: rs.fs(15),
    color: PALETTE.text,
    padding: 0,
  },
  clear: {
    width: rs.ms(24),
    height: rs.ms(24),
    borderRadius: rs.ms(12),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
});
