import React, { useCallback } from 'react';
import { FlatList, type ListRenderItem, StyleSheet } from 'react-native';
import { CityCard } from './CityCard';
import { getCityIcon } from './cityIcons';
import { CARD_GAP, NUM_COLUMNS, SCREEN_PADDING } from './layout';

export interface CityItem {
  name: string;
  state: string;
}

export interface CityGridProps {
  cities: CityItem[];
  selectedCity: string;
  onSelectCity: (name: string) => void;
  ListHeaderComponent?: React.ReactElement | null;
  ListEmptyComponent?: React.ReactElement | null;
  bottomInset: number;
}

const keyExtractor = (item: CityItem) => `${item.name}-${item.state}`;

// Same case-insensitive compare the rest of the flow uses to mark the active city.
const isSame = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

function CityGridComponent({
  cities,
  selectedCity,
  onSelectCity,
  ListHeaderComponent,
  ListEmptyComponent,
  bottomInset,
}: CityGridProps) {
  const renderItem = useCallback<ListRenderItem<CityItem>>(
    ({ item, index }) => (
      <CityCard
        name={item.name}
        state={item.state}
        selected={isSame(item.name, selectedCity)}
        onPress={onSelectCity}
        icon={getCityIcon(item.name, index)}
      />
    ),
    [selectedCity, onSelectCity],
  );

  return (
    <FlatList
      data={cities}
      renderItem={renderItem}
      keyExtractor={keyExtractor}
      numColumns={NUM_COLUMNS}
      columnWrapperStyle={styles.column}
      contentContainerStyle={[styles.content, { paddingBottom: bottomInset + 32 }]}
      ListHeaderComponent={ListHeaderComponent}
      ListEmptyComponent={ListEmptyComponent}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      initialNumToRender={18}
      windowSize={11}
      removeClippedSubviews={false}
    />
  );
}

export const CityGrid = React.memo(CityGridComponent);

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: SCREEN_PADDING,
    gap: CARD_GAP, // vertical spacing between rows
  },
  column: {
    gap: CARD_GAP, // horizontal spacing between cards
  },
});
