import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft } from 'lucide-react-native';
import { SearchBar } from './SearchBar';
import { CurrentLocationCard } from './CurrentLocationCard';
import { CityGrid } from './CityGrid';
import { useCitySelection, type CitySelectionMode } from './useCitySelection';
import { FONT, PALETTE, SCREEN_PADDING } from './layout';
import * as rs from '@/lib/responsive';

export type { CitySelectionMode };

export default function CitySelectionScreen({ mode }: { mode: CitySelectionMode }) {
  const insets = useSafeAreaInsets();
  const s = useCitySelection(mode);

  const listHeader = (
    <View>
      {!s.isSearching && (
        <CurrentLocationCard
          title="Use current location"
          subtitle={s.liveSubtitle}
          detecting={s.detecting}
          active={s.usingLive}
          onPress={s.onLivePress}
        />
      )}
      <Text style={styles.sectionHeading}>{s.isSearching ? 'SEARCH RESULTS' : 'POPULAR CITIES'}</Text>
    </View>
  );

  const listEmpty = s.isSearching ? (
    <View style={styles.empty}>
      <Text style={styles.emptyTitle}>No city matches “{s.query.trim()}”</Text>
      <Text style={styles.emptyHint}>Try a different spelling.</Text>
    </View>
  ) : null;

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      {/* Sticky header: back + title + search */}
      <View style={styles.header}>
        <Pressable onPress={s.handleBack} hitSlop={10} style={styles.backBtn} accessibilityLabel="Back">
          <ArrowLeft size={rs.ms(20)} color={PALETTE.text} strokeWidth={2.2} />
        </Pressable>
        <Text style={styles.title}>Where to?</Text>
        <Text style={styles.subtitle}>Pick your city to discover events nearby</Text>
        <SearchBar value={s.query} onChangeText={s.setQuery} onClear={() => s.setQuery('')} />
      </View>

      <CityGrid
        cities={s.cities}
        selectedCity={s.highlightedCity}
        onSelectCity={s.handleSelectCity}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={listEmpty}
        bottomInset={insets.bottom}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: PALETTE.background,
  },
  header: {
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: rs.ms(8),
    paddingBottom: rs.ms(16),
    gap: rs.ms(8),
  },
  backBtn: {
    width: rs.ms(44),
    height: rs.ms(44),
    borderRadius: rs.ms(14),
    backgroundColor: PALETTE.card,
    borderWidth: 1,
    borderColor: PALETTE.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: rs.ms(8),
  },
  title: {
    fontFamily: FONT.semiBold,
    fontSize: rs.fs(30),
    lineHeight: rs.fs(36),
    color: PALETTE.text,
    fontWeight: '700',
  },
  subtitle: {
    fontFamily: FONT.regular,
    fontSize: rs.fs(15),
    color: PALETTE.textSecondary,
    marginBottom: rs.ms(8),
  },
  sectionHeading: {
    fontFamily: FONT.semiBold,
    fontSize: rs.fs(14),
    fontWeight: '700',
    letterSpacing: 1.2,
    color: PALETTE.textSecondary,
    marginTop: rs.ms(20),
    marginBottom: rs.ms(14),
  },
  empty: {
    alignItems: 'center',
    paddingTop: rs.ms(40),
  },
  emptyTitle: {
    fontFamily: FONT.semiBold,
    fontSize: rs.fs(15),
    color: PALETTE.text,
    textAlign: 'center',
  },
  emptyHint: {
    fontFamily: FONT.regular,
    fontSize: rs.fs(13),
    color: PALETTE.textSecondary,
    textAlign: 'center',
    marginTop: rs.ms(4),
  },
});
