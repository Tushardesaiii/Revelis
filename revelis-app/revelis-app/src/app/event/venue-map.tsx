import React, { useState, useCallback, useMemo } from 'react';
import { View, ScrollView, Pressable, StyleSheet } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInDown, FadeIn } from 'react-native-reanimated';
import * as haptics from '@/lib/haptics';
import { COLORS, GRADIENTS, TYPOGRAPHY, SPACING, RADIUS, EFFECTS } from '@/constants/theme';
import { SCREEN_PADDING, SCREEN_WIDTH } from '@/constants/layout';
import {
  GlassCard,
  GradientText,
  SearchBar,
  GlassBackButton,
} from '@/components/ui';
import {
  ReveliLogo,
  IconLocation,
  IconSearch,
  IconMap,
} from '@/components/icons';
import { useEvent } from '@/features/events';
import { VenueMapSkeleton } from '@/components/skeletons';
import * as rs from '@/lib/responsive';

// ─── Zone Data ──────────────────────────────────────────────────────────────

interface MapZone {
  id: string;
  name: string;
  type: string;
  color: string;
  description: string;
  tags: string[];
  x: number;
  y: number;
  w: number;
  h: number;
}

const MAP_ZONES: MapZone[] = [
  {
    id: 'stage',
    name: 'STAGE',
    type: 'Main Performance Area',
    color: COLORS.neonPink,
    description: 'Enjoy high energy Garba, live DJs, and amazing performances.',
    tags: ['Best view', 'High energy zone', 'Crowd Favorite'],
    x: 0.25, y: 0.02, w: 0.5, h: 0.13,
  },
  {
    id: 'vip-lounge',
    name: 'VIP LOUNGE',
    type: 'Premium Area',
    color: COLORS.royalPurple,
    description: 'Exclusive lounge with premium seating, food, and drinks.',
    tags: ['Premium', 'Exclusive', 'Lounge seating'],
    x: 0, y: 0.02, w: 0.22, h: 0.2,
  },
  {
    id: 'food-court',
    name: 'FOOD COURT',
    type: 'Dining Area',
    color: COLORS.warning,
    description: 'Wide variety of Gujarati snacks, drinks, and cuisine.',
    tags: ['Vegetarian', 'Street food', 'Drinks'],
    x: 0.78, y: 0.02, w: 0.22, h: 0.2,
  },
  {
    id: 'garba-arena',
    name: 'GARBA ARENA',
    type: 'Main Dance Floor',
    color: COLORS.electricBlue,
    description: 'Open dance floor for garba and raas. The heart of the event.',
    tags: ['Main arena', 'Open floor', 'Central'],
    x: 0.15, y: 0.25, w: 0.7, h: 0.3,
  },
  {
    id: 'entry-gate-1',
    name: 'ENTRY\nGATE 1',
    type: 'Main Entrance',
    color: COLORS.success,
    description: 'Primary entry point with ticket scanning and security check.',
    tags: ['Gate A', 'General entry', 'ID check'],
    x: 0, y: 0.35, w: 0.13, h: 0.18,
  },
  {
    id: 'medical',
    name: 'MEDICAL',
    type: 'First Aid Station',
    color: COLORS.danger,
    description: 'Equipped medical station with trained staff available 24/7.',
    tags: ['First aid', '24/7 staff', 'Emergency'],
    x: 0, y: 0.58, w: 0.2, h: 0.12,
  },
  {
    id: 'parking',
    name: 'PARKING ZONE',
    type: 'Vehicle Parking',
    color: COLORS.mutedText,
    description: 'Multi-zone parking with valet options available.',
    tags: ['Car', 'Bike', 'Valet'],
    x: 0, y: 0.73, w: 0.35, h: 0.15,
  },
  {
    id: 'entry-gate-2',
    name: 'ENTRY GATE 2',
    type: 'Secondary Entrance',
    color: COLORS.success,
    description: 'Secondary entry point with separate queue for faster access.',
    tags: ['Gate B', 'Fast lane', 'ID check'],
    x: 0.38, y: 0.82, w: 0.28, h: 0.1,
  },
  {
    id: 'exit-gate',
    name: 'EXIT GATE',
    type: 'Exit',
    color: COLORS.danger,
    description: 'Main exit point. Follow signage for safe and smooth exit.',
    tags: ['Exit only', 'Follow signs', 'Shuttle pick-up'],
    x: 0.7, y: 0.82, w: 0.3, h: 0.1,
  },
  {
    id: 'washroom',
    name: 'WC',
    type: 'Restrooms',
    color: COLORS.cyanGlow,
    description: 'Clean restroom facilities maintained throughout the event.',
    tags: ['Clean', 'Accessible', 'Well-maintained'],
    x: 0.87, y: 0.55, w: 0.13, h: 0.12,
  },
];

const LEGEND_ITEMS = [
  { label: 'Entry Gate', color: COLORS.success },
  { label: 'Exit Gate', color: COLORS.danger },
  { label: 'Food Court', color: COLORS.warning },
  { label: 'Washroom', color: COLORS.cyanGlow },
  { label: 'Medical', color: COLORS.danger },
  { label: 'VIP Lounge', color: COLORS.royalPurple },
  { label: 'Parking', color: COLORS.mutedText },
  { label: 'You are here', color: COLORS.neonPink },
];

// ─── Screen ─────────────────────────────────────────────────────────────────

export default function EventVenueMapScreen() {
  const router = useRouter();
  const { eventId } = useLocalSearchParams<{ eventId: string }>();
  const insets = useSafeAreaInsets();
  const { data: currentEvent } = useEvent(eventId);

  const event = currentEvent;

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedZone, setSelectedZone] = useState<MapZone>(MAP_ZONES[0]);

  const filteredZones = useMemo(() => {
    if (!searchQuery.trim()) return MAP_ZONES;
    const q = searchQuery.toLowerCase();
    return MAP_ZONES.filter(
      (z) =>
        z.name.toLowerCase().includes(q) ||
        z.type.toLowerCase().includes(q) ||
        z.tags.some((t) => t.toLowerCase().includes(q)),
    );
  }, [searchQuery]);

  const handleZonePress = useCallback((zone: MapZone) => {
    haptics.tap();
    setSelectedZone(zone);
  }, []);

  if (!event) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top }]}>
        <View style={[styles.headerRow, { paddingHorizontal: SCREEN_PADDING }]}>
          <GlassBackButton onPress={() => router.back()} />
          <ReveliLogo size={rs.ms(36)} />
        </View>
        <VenueMapSkeleton />
      </View>
    );
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: insets.bottom + 100 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Header ────────────────────────────────────────────────── */}
        <Animated.View entering={FadeInDown.duration(400)} style={styles.header}>
          <View style={styles.headerRow}>
            <GlassBackButton onPress={() => router.back()} />
            <ReveliLogo size={rs.ms(36)} />
          </View>

          <GradientText text="Venue Map" style={styles.heroTitle} />
          <Text
            style={styles.heroEventName}
            accessibilityRole="header"
            numberOfLines={1}
          >
            {event.title}
          </Text>
          <View style={styles.heroMeta}>
            <IconLocation size={rs.ms(12)} color={COLORS.textSecondary} />
            <Text style={styles.heroAddress} numberOfLines={1}>
              {event.venue.address}
            </Text>
          </View>
        </Animated.View>

        {/* ── Search ────────────────────────────────────────────────── */}
        <Animated.View entering={FadeInDown.delay(100).duration(400)}>
          <SearchBar
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Find gate, seat, food, washroom..."
          />
        </Animated.View>

        {/* ── Interactive Map ───────────────────────────────────────── */}
        <Animated.View entering={FadeInDown.delay(200).duration(400)}>
          <GlassCard style={styles.mapCard} hasBorder={false}>
            <View style={styles.mapContainer}>
              {/* Background grid lines for visual texture */}
              <View style={styles.gridOverlay}>
                {[0.25, 0.5, 0.75].map((pos) => (
                  <React.Fragment key={`grid-${pos}`}>
                    <View
                      style={[
                        styles.gridLineH,
                        { top: `${pos * 100}%` },
                      ]}
                    />
                    <View
                      style={[
                        styles.gridLineV,
                        { left: `${pos * 100}%` },
                      ]}
                    />
                  </React.Fragment>
                ))}
              </View>

              {/* Zones */}
              {filteredZones.map((zone) => {
                const isSelected = selectedZone?.id === zone.id;
                const isLarge = zone.w > 0.3;
                const isMedium = zone.w > 0.18;

                return (
                  <Pressable
                    key={zone.id}
                    onPress={() => handleZonePress(zone)}
                    accessibilityRole="button"
                    accessibilityLabel={`${zone.name.replace('\n', ' ')}, ${zone.type}`}
                    accessibilityState={{ selected: isSelected }}
                    accessibilityHint="Double tap to view zone details"
                    style={[
                      styles.mapZone,
                      {
                        left: `${zone.x * 100}%`,
                        top: `${zone.y * 100}%`,
                        width: `${zone.w * 100}%`,
                        height: `${zone.h * 100}%`,
                        backgroundColor: `${zone.color}${isSelected ? '44' : '18'}`,
                        borderColor: isSelected ? zone.color : `${zone.color}44`,
                        borderWidth: isSelected ? 2 : 1,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.mapZoneLabel,
                        {
                          color: zone.color,
                          fontSize: isLarge ? 13 : isMedium ? 11 : 8,
                        },
                      ]}
                      numberOfLines={2}
                    >
                      {zone.name}
                    </Text>
                  </Pressable>
                );
              })}

              {/* "You are here" pulsing marker */}
              <View
                style={styles.youAreHere}
                accessibilityLabel="Your current location"
              >
                <View style={styles.youPulseOuter} />
                <View style={styles.youDot} />
              </View>
            </View>
          </GlassCard>
        </Animated.View>

        {/* ── Legend ─────────────────────────────────────────────────── */}
        <Animated.View entering={FadeInDown.delay(300).duration(400)}>
          <View style={styles.legendRow}>
            {LEGEND_ITEMS.map((item) => (
              <View key={item.label} style={styles.legendItem}>
                <View
                  style={[styles.legendDot, { backgroundColor: item.color }]}
                />
                <Text style={styles.legendLabel}>{item.label}</Text>
              </View>
            ))}
          </View>
        </Animated.View>

        {/* ── Selected Zone Detail Card ──────────────────────────────── */}
        {selectedZone && (
          <Animated.View entering={FadeIn.duration(300)} key={selectedZone.id}>
            <GlassCard style={styles.detailCard}>
              <View style={styles.detailHeader}>
                <View
                  style={[
                    styles.detailIcon,
                    { backgroundColor: `${selectedZone.color}22` },
                  ]}
                >
                  <IconMap size={rs.ms(20)} color={selectedZone.color} />
                </View>
                <View style={styles.detailHeaderText}>
                  <Text style={styles.detailName}>
                    {selectedZone.name.replace('\n', ' ')}
                  </Text>
                  <Text style={styles.detailType}>{selectedZone.type}</Text>
                </View>
              </View>
              <Text style={styles.detailDesc}>{selectedZone.description}</Text>
              <View style={styles.detailTags}>
                {selectedZone.tags.map((tag) => (
                  <View key={tag} style={styles.detailTag}>
                    <Text style={styles.detailTagText}>{tag}</Text>
                  </View>
                ))}
              </View>
            </GlassCard>
          </Animated.View>
        )}
      </ScrollView>
    </View>
  );
}

// ─── Styles ─────────────────────────────────────────────────────────────────

const MAP_HEIGHT = 360;

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.appBlack,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: SCREEN_PADDING,
  },

  // Loading / empty state
  loadingWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: SCREEN_PADDING,
  },
  loadingText: {
    ...TYPOGRAPHY.body,
    color: COLORS.textSecondary,
  },

  // Header
  header: {
    marginBottom: SPACING.lg,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    marginBottom: SPACING.md,
  },
  heroTitle: {
    ...TYPOGRAPHY.sectionTitle,
    marginBottom: SPACING.xs,
  },
  heroEventName: {
    ...TYPOGRAPHY.body,
    color: COLORS.textPrimary,
    fontWeight: '600',
  },
  heroMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs.ms(4),
    marginTop: rs.ms(4),
  },
  heroAddress: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    flex: 1,
  },

  // Map
  mapCard: {
    marginTop: SPACING.lg,
    marginBottom: SPACING.lg,
    backgroundColor: COLORS.glassCard,
    borderRadius: RADIUS.card,
    padding: SPACING.md,
  },
  mapContainer: {
    height: MAP_HEIGHT,
    position: 'relative',
    borderRadius: RADIUS.card - 4,
    overflow: 'hidden',
  },
  gridOverlay: {
    ...StyleSheet.absoluteFillObject,
  },
  gridLineH: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: rs.ms(1),
    backgroundColor: `${COLORS.stroke}33`,
  },
  gridLineV: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: rs.ms(1),
    backgroundColor: `${COLORS.stroke}33`,
  },
  mapZone: {
    position: 'absolute',
    borderRadius: rs.ms(8),
    justifyContent: 'center',
    alignItems: 'center',
    padding: rs.ms(2),
  },
  mapZoneLabel: {
    fontWeight: '700',
    textAlign: 'center',
    letterSpacing: 0.5,
  },

  // "You are here" marker
  youAreHere: {
    position: 'absolute',
    left: '58%',
    top: '52%',
    width: rs.ms(24),
    height: rs.ms(24),
    justifyContent: 'center',
    alignItems: 'center',
  },
  youPulseOuter: {
    position: 'absolute',
    width: rs.ms(24),
    height: rs.ms(24),
    borderRadius: rs.ms(12),
    backgroundColor: `${COLORS.neonPink}22`,
  },
  youDot: {
    width: rs.ms(10),
    height: rs.ms(10),
    borderRadius: rs.ms(5),
    backgroundColor: COLORS.neonPink,
    borderWidth: 2,
    borderColor: COLORS.white,
  },

  // Legend
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.md,
    marginBottom: SPACING.xl,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  legendDot: {
    width: rs.ms(8),
    height: rs.ms(8),
    borderRadius: rs.ms(4),
  },
  legendLabel: {
    ...TYPOGRAPHY.label,
    color: COLORS.textSecondary,
  },

  // Detail Card
  detailCard: {
    padding: SPACING.lg,
    marginBottom: SPACING.xl,
  },
  detailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    marginBottom: SPACING.md,
  },
  detailHeaderText: {
    flex: 1,
  },
  detailIcon: {
    width: rs.ms(44),
    height: rs.ms(44),
    borderRadius: rs.ms(12),
    justifyContent: 'center',
    alignItems: 'center',
  },
  detailName: {
    ...TYPOGRAPHY.body,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  detailType: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    marginTop: rs.ms(2),
  },
  detailDesc: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
    lineHeight: rs.fs(22),
    marginBottom: SPACING.md,
  },
  detailTags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  detailTag: {
    backgroundColor: '#0D0D0F',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.chip,
    borderWidth: 1,
    borderColor: COLORS.stroke,
  },
  detailTagText: {
    ...TYPOGRAPHY.label,
    color: COLORS.textSecondary,
  },
});
