import React, { useEffect, useState } from 'react';
import { View, Pressable, ScrollView, StyleSheet, Dimensions } from 'react-native';
import { Text } from '@/components/ui/AppText';
import * as haptics from '@/lib/haptics';
import { COLORS, TYPOGRAPHY, FONTS, SPACING, RADIUS } from '@/constants/theme';
import { BottomSheet, GradientButton } from '@/components/ui';
import {
  DATE_OPTIONS,
  PRICE_OPTIONS,
  SORT_OPTIONS,
  DEFAULT_FEED_FILTERS,
  activeFilterCount,
  type FeedFilters,
} from '@/lib/feedFilters';
import * as rs from '@/lib/responsive';

const { height: SCREEN_H } = Dimensions.get('window');
const SCROLL_MAX = Math.round(SCREEN_H * 0.48);

interface FeedFilterSheetProps {
  visible: boolean;
  filters: FeedFilters;
  onClose: () => void;
  onApply: (next: FeedFilters) => void;
}

/** Bottom-sheet filter for the home feed: date, price, sort + featured toggle. */
export function FeedFilterSheet({ visible, filters, onClose, onApply }: FeedFilterSheetProps) {
  const [draft, setDraft] = useState<FeedFilters>(filters);

  // Re-sync the draft to the applied filters each time the sheet opens.
  useEffect(() => {
    if (visible) setDraft(filters);
  }, [visible, filters]);

  const set = <K extends keyof FeedFilters>(key: K, value: FeedFilters[K]) => {
    haptics.tap();
    setDraft((d) => ({ ...d, [key]: value }));
  };

  const activeCount = activeFilterCount(draft);

  return (
    <BottomSheet isVisible={visible} onClose={onClose} snapPoints={[86]}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Filters</Text>
        {activeCount > 0 && (
          <View style={styles.headerCountPill}>
            <Text style={styles.headerCountText}>{activeCount} active</Text>
          </View>
        )}
      </View>
      <ScrollView style={{ maxHeight: SCROLL_MAX }} showsVerticalScrollIndicator={false} bounces={false}>
        <Section title="Date">
          <ChipRow>
            {DATE_OPTIONS.map((o) => (
              <Chip key={o.value} label={o.label} active={draft.date === o.value} onPress={() => set('date', o.value)} />
            ))}
          </ChipRow>
        </Section>

        <Section title="Price">
          <ChipRow>
            {PRICE_OPTIONS.map((o) => (
              <Chip key={o.value} label={o.label} active={draft.price === o.value} onPress={() => set('price', o.value)} />
            ))}
          </ChipRow>
        </Section>

        <Section title="Sort by">
          <ChipRow>
            {SORT_OPTIONS.map((o) => (
              <Chip key={o.value} label={o.label} active={draft.sort === o.value} onPress={() => set('sort', o.value)} />
            ))}
          </ChipRow>
        </Section>

        <Section title="More">
          <ChipRow>
            <Chip
              label="Featured only"
              active={draft.featuredOnly}
              onPress={() => set('featuredOnly', !draft.featuredOnly)}
            />
          </ChipRow>
        </Section>
      </ScrollView>

      <View style={styles.actions}>
        <View style={styles.btnSlot}>
          <Pressable
            onPress={() => setDraft(DEFAULT_FEED_FILTERS)}
            style={styles.clearBtn}
            accessibilityRole="button"
            accessibilityLabel="Clear all filters"
          >
            <Text style={styles.clearText}>Clear</Text>
          </Pressable>
        </View>
        <View style={styles.btnSlot}>
          <GradientButton
            title={activeCount > 0 ? `Apply (${activeCount})` : 'Apply'}
            onPress={() => onApply(draft)}
            size="md"
            fullWidth
            holo
            shimmer
          />
        </View>
      </View>
    </BottomSheet>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

function ChipRow({ children }: { children: React.ReactNode }) {
  return <View style={styles.chipRow}>{children}</View>;
}

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.chip, active && styles.chipActive]}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={label}
    >
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Compact header (smaller than the default bottom-sheet title).
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    marginBottom: SPACING.lg,
  },
  headerTitle: {
    fontFamily: FONTS.semiBold,
    fontSize: rs.fs(18),
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  headerCountPill: {
    borderRadius: RADIUS.full,
    backgroundColor: `${COLORS.neonPink}1F`,
    paddingHorizontal: SPACING.sm,
    paddingVertical: rs.ms(2),
  },
  headerCountText: {
    ...TYPOGRAPHY.label,
    fontFamily: FONTS.semiBold,
    fontWeight: '700',
    color: COLORS.neonPink,
  },
  section: { marginBottom: SPACING.lg },
  sectionTitle: {
    ...TYPOGRAPHY.bodySmall,
    fontFamily: FONTS.semiBold,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: SPACING.sm,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  chip: {
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: COLORS.stroke,
    backgroundColor: COLORS.glassCard,
    paddingHorizontal: SPACING.md,
    paddingVertical: rs.ms(8),
  },
  chipActive: {
    borderColor: COLORS.neonPink,
    backgroundColor: `${COLORS.neonPink}1F`,
  },
  chipText: { ...TYPOGRAPHY.caption, fontFamily: FONTS.medium, color: COLORS.textSecondary },
  chipTextActive: { color: COLORS.neonPink, fontFamily: FONTS.semiBold, fontWeight: '600' },
  // Right-aligned action row: two equally-sized buttons (Clear + Apply).
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: SPACING.sm,
    marginTop: SPACING.lg,
  },
  btnSlot: { width: rs.ms(120) },
  clearBtn: {
    height: rs.ms(52),
    borderRadius: rs.ms(26),
    borderWidth: 1,
    borderColor: COLORS.brightStroke,
    backgroundColor: COLORS.glassCard,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearText: {
    ...TYPOGRAPHY.bodySmall,
    fontFamily: FONTS.semiBold,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
});

export default FeedFilterSheet;
