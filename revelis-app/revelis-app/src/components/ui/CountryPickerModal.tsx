import React, { useEffect } from 'react';
import { View, Pressable, StyleSheet, SectionList, Dimensions, Platform, BackHandler } from 'react-native';
import { Text, TextInput } from '@/components/ui/AppText';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  runOnJS,
  Easing,
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { Search, X, Check, SearchX } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as haptics from '@/lib/haptics';
import { FONTS } from '@/constants/theme';
import { stripLeadingSpace } from '@/lib/text';
import { flagFor, type Country } from '@/constants/countries';
import { useCountryPicker } from '@/hooks/useCountryPicker';
import type { PickerItem } from '@/lib/countryPicker';
import * as rs from '@/lib/responsive';

interface Props {
  visible: boolean;
  /** Preferred: the currently selected country. */
  selectedCountry?: Country | null;
  /** Back-compat: select by ISO code (used if `selectedCountry` is absent). */
  selectedIso?: string;
  onSelect: (country: Country) => void;
  onClose: () => void;
  searchPlaceholder?: string;
  /** Reserved — the sheet is designed dark-first. Light mode is not yet themed. */
  darkMode?: boolean;
}

/* ── Design tokens (local to the sheet so the redesign is self-contained) ──── */
const C = {
  sheetBg: '#09090D',
  searchBg: '#11131A',
  hairline: 'rgba(255,255,255,0.06)',
  hairlineSoft: 'rgba(255,255,255,0.05)',
  handle: 'rgba(255,255,255,0.18)',
  flagTile: 'rgba(255,255,255,0.04)',
  white: '#FFFFFF',
  subtitle: 'rgba(255,255,255,0.55)',
  placeholder: 'rgba(255,255,255,0.35)',
  dial: 'rgba(255,255,255,0.65)',
  header: 'rgba(255,255,255,0.42)',
  selectedTile: 'rgba(255,79,163,0.10)',
  selectedRow: 'rgba(255,255,255,0.05)',
  accent: '#FF4FA3',
  clearBg: 'rgba(255,255,255,0.10)',
} as const;

const { height: SCREEN_H } = Dimensions.get('window');
const SHEET_HEIGHT = Math.round(SCREEN_H * 0.9);
const ROW_H = 68;

// Smooth, premium, NON-bouncy motion. (This app's sheets deliberately avoid
// spring overshoot — a bouncy open was rejected before; keep it a clean glide.)
const OPEN = { duration: 300, easing: Easing.out(Easing.cubic) } as const;
const CLOSE = { duration: 220, easing: Easing.in(Easing.cubic) } as const;
const DRAG_DISMISS = 130;

/* ── Row ───────────────────────────────────────────────────────────────────
 * Memoised so only the ~dozen on-screen rows ever re-render. Owns a tiny
 * press-scale spring-free animation for a tactile, high-end feel. */
const CountryRow = React.memo(function CountryRow({
  country,
  active,
  onSelect,
}: {
  country: Country;
  active: boolean;
  onSelect: (c: Country) => void;
}) {
  const scale = useSharedValue(1);
  const animStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <Pressable
      onPressIn={() => {
        scale.value = withTiming(0.98, { duration: 90 });
      }}
      onPressOut={() => {
        scale.value = withTiming(1, { duration: 130 });
      }}
      onPress={() => onSelect(country)}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={`${country.name}, dialing code plus ${country.dial}`}
    >
      <Animated.View style={[styles.row, active && styles.rowActive, animStyle]}>
        <View style={[styles.flagTile, active && styles.flagTileActive]}>
          <Text style={styles.flag} allowFontScaling={false}>
            {flagFor(country.iso)}
          </Text>
        </View>
        <Text style={[styles.name, active && styles.nameActive]} numberOfLines={1} ellipsizeMode="tail">
          {country.name}
        </Text>
        <Text style={[styles.dial, active && styles.dialActive]}>+{country.dial}</Text>
        <View style={styles.checkSlot}>
          {active ? <Check size={rs.ms(19)} color={C.accent} strokeWidth={2.75} /> : null}
        </View>
      </Animated.View>
    </Pressable>
  );
});

/**
 * Premium "Select country" bottom sheet for phone-number auth.
 *
 * A swipe-to-dismiss sheet (drag the header, tap the scrim, or press Android
 * back). Browsing shows Recent → Suggested → sticky A–Z; typing switches to a
 * flat ranked search over name / ISO / clean dial code. Built on the app's
 * bundled stack (Reanimated + Gesture Handler + virtualized SectionList) so it
 * runs in plain Expo Go and Android APK builds alike.
 */
export default function CountryPickerModal({
  visible,
  selectedCountry,
  selectedIso,
  onSelect,
  onClose,
  searchPlaceholder = 'Search country or code',
}: Props) {
  const insets = useSafeAreaInsets();
  const activeIso = selectedCountry?.iso ?? selectedIso;
  const { query, setQuery, hasQuery, searching, sections, registerRecent } = useCountryPicker(visible);

  const [rendered, setRendered] = React.useState(visible);
  const translateY = useSharedValue(SHEET_HEIGHT);
  const backdropOpacity = useSharedValue(0);
  const context = useSharedValue(0);

  // Mount on open; keep mounted through the close slide, then unmount.
  useEffect(() => {
    if (visible) {
      setRendered(true);
      haptics.tap();
      translateY.value = withTiming(0, OPEN);
      backdropOpacity.value = withTiming(1, { duration: 240 });
    } else {
      backdropOpacity.value = withTiming(0, { duration: 180 });
      translateY.value = withTiming(SHEET_HEIGHT, CLOSE, (finished) => {
        if (finished) runOnJS(setRendered)(false);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  // Android hardware back closes the sheet while it's open.
  useEffect(() => {
    if (!visible) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [visible, onClose]);

  const handleSelect = React.useCallback(
    (country: Country) => {
      haptics.tap();
      registerRecent(country.iso);
      onSelect(country);
      onClose();
    },
    [onSelect, onClose, registerRecent],
  );

  // Only the header grabs the pan gesture, so list scrolling and text taps are
  // never captured by the swipe-to-dismiss.
  const pan = Gesture.Pan()
    .onStart(() => {
      context.value = translateY.value;
    })
    .onUpdate((e) => {
      translateY.value = Math.max(0, context.value + e.translationY);
    })
    .onEnd((e) => {
      if (e.translationY > DRAG_DISMISS || e.velocityY > 700) {
        backdropOpacity.value = withTiming(0, { duration: 180 });
        translateY.value = withTiming(SHEET_HEIGHT, CLOSE, (finished) => {
          if (finished) runOnJS(onClose)();
        });
      } else {
        translateY.value = withTiming(0, OPEN);
      }
    });

  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: translateY.value }] }));
  const backdropStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.value,
    pointerEvents: backdropOpacity.value > 0 ? ('auto' as const) : ('none' as const),
  }));

  const renderItem = React.useCallback(
    ({ item }: { item: PickerItem }) => (
      <CountryRow country={item} active={item.iso === activeIso} onSelect={handleSelect} />
    ),
    [activeIso, handleSelect],
  );

  if (!rendered) return null;

  return (
    <View style={styles.overlay} pointerEvents="box-none">
      <Animated.View style={[styles.backdrop, backdropStyle]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close country picker" />
      </Animated.View>

      <Animated.View
        style={[styles.sheet, { height: SHEET_HEIGHT, paddingBottom: insets.bottom }, sheetStyle]}
      >
        {/* Header + handle — the only pan-to-dismiss surface. */}
        <GestureDetector gesture={pan}>
          <View style={styles.header}>
            <View style={styles.handle} />
            <Text style={styles.title} allowFontScaling accessibilityRole="header">
              Select country
            </Text>
            <Text style={styles.subtitle}>Search by country name or dialing code</Text>
          </View>
        </GestureDetector>

        {/* Search */}
        <View style={styles.searchWrap}>
          <Search size={rs.ms(19)} color={C.placeholder} strokeWidth={2} />
          <TextInput
            style={styles.searchInput}
            value={query}
            onChangeText={(t) => setQuery(stripLeadingSpace(t))}
            placeholder={searchPlaceholder}
            placeholderTextColor={C.placeholder}
            autoCapitalize="none"
            autoCorrect={false}
            selectionColor={C.accent}
            returnKeyType="search"
            accessibilityLabel="Search countries"
          />
          {hasQuery ? (
            <Pressable
              onPress={() => setQuery('')}
              hitSlop={10}
              style={styles.clearBtn}
              accessibilityRole="button"
              accessibilityLabel="Clear search"
            >
              <X size={rs.ms(13)} color={C.white} strokeWidth={2.75} />
            </Pressable>
          ) : null}
        </View>

        {/* List */}
        <SectionList
          sections={sections}
          style={styles.list}
          keyExtractor={(item) => item._k ?? item.iso}
          renderItem={renderItem}
          stickySectionHeadersEnabled={!searching}
          renderSectionHeader={({ section }) =>
            section.title ? (
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionHeaderText}>{section.title.toUpperCase()}</Text>
              </View>
            ) : null
          }
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
          initialNumToRender={14}
          maxToRenderPerBatch={12}
          windowSize={11}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <View style={styles.emptyIcon}>
                <SearchX size={rs.ms(26)} color={C.subtitle} strokeWidth={1.75} />
              </View>
              <Text style={styles.emptyTitle}>No matching country found.</Text>
              <Text style={styles.emptyHint}>Try a country name or a dial code like “91”.</Text>
            </View>
          }
        />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFillObject, zIndex: 1000, elevation: 1000 },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.62)',
  },
  sheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: C.sheetBg,
    borderTopLeftRadius: rs.ms(30),
    borderTopRightRadius: rs.ms(30),
    borderWidth: 1,
    borderColor: C.hairline,
    overflow: 'hidden',
    // Soft, non-glowing elevation.
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: rs.ms(-8) },
        shadowOpacity: 0.5,
        shadowRadius: rs.ms(24),
      },
      android: { elevation: 24 },
    }),
  },

  /* Header */
  header: {
    paddingTop: rs.ms(12),
    paddingHorizontal: rs.ms(24),
    paddingBottom: rs.ms(16),
  },
  handle: {
    width: rs.ms(48),
    height: rs.ms(5),
    borderRadius: rs.ms(999),
    backgroundColor: C.handle,
    alignSelf: 'center',
    marginBottom: rs.ms(22),
  },
  title: {
    fontFamily: FONTS.bold,
    fontSize: rs.fs(28),
    lineHeight: rs.fs(34),
    letterSpacing: -0.4,
    color: C.white,
  },
  subtitle: {
    fontFamily: FONTS.regular,
    fontSize: rs.fs(14),
    lineHeight: rs.fs(20),
    color: C.subtitle,
    marginTop: rs.ms(6),
  },

  /* Search */
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs.ms(12),
    height: rs.ms(56),
    marginHorizontal: rs.ms(24),
    marginBottom: rs.ms(12),
    paddingHorizontal: rs.ms(16),
    borderRadius: rs.ms(18),
    backgroundColor: C.searchBg,
    borderWidth: 1,
    borderColor: C.hairlineSoft,
  },
  searchInput: {
    flex: 1,
    fontFamily: FONTS.medium,
    fontSize: rs.fs(16),
    color: C.white,
    padding: 0,
    includeFontPadding: false,
  },
  clearBtn: {
    width: rs.ms(24),
    height: rs.ms(24),
    borderRadius: rs.ms(12),
    backgroundColor: C.clearBg,
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* List */
  list: { flex: 1 },
  listContent: { paddingBottom: rs.ms(24) },

  sectionHeader: {
    backgroundColor: C.sheetBg,
    paddingHorizontal: rs.ms(24),
    paddingTop: rs.ms(14),
    paddingBottom: rs.ms(8),
  },
  sectionHeaderText: {
    fontFamily: FONTS.semiBold,
    fontSize: rs.fs(12),
    letterSpacing: 1.2,
    color: C.header,
  },

  /* Row */
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    height: ROW_H,
    paddingHorizontal: rs.ms(24),
    gap: rs.ms(14),
  },
  rowActive: {
    backgroundColor: C.selectedRow,
  },
  flagTile: {
    width: rs.ms(42),
    height: rs.ms(42),
    borderRadius: rs.ms(12),
    backgroundColor: C.flagTile,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flagTileActive: {
    backgroundColor: C.selectedTile,
  },
  flag: {
    fontSize: rs.fs(24),
    lineHeight: Platform.OS === 'ios' ? 40 : 42,
    textAlign: 'center',
  },
  name: {
    flex: 1,
    fontFamily: FONTS.semiBold,
    fontSize: rs.fs(17),
    color: C.white,
  },
  nameActive: {
    color: C.white,
  },
  dial: {
    fontFamily: FONTS.medium,
    fontSize: rs.fs(16),
    color: C.dial,
    minWidth: rs.ms(52),
    textAlign: 'right',
  },
  dialActive: {
    color: C.accent,
    fontFamily: FONTS.semiBold,
  },
  checkSlot: {
    width: rs.ms(22),
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* Empty */
  emptyWrap: {
    alignItems: 'center',
    marginTop: rs.ms(56),
    paddingHorizontal: rs.ms(40),
  },
  emptyIcon: {
    width: rs.ms(64),
    height: rs.ms(64),
    borderRadius: rs.ms(20),
    backgroundColor: C.flagTile,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: rs.ms(18),
  },
  emptyTitle: {
    fontFamily: FONTS.semiBold,
    fontSize: rs.fs(16),
    color: C.white,
    textAlign: 'center',
  },
  emptyHint: {
    fontFamily: FONTS.regular,
    fontSize: rs.fs(14),
    color: C.subtitle,
    textAlign: 'center',
    marginTop: rs.ms(6),
  },
});
