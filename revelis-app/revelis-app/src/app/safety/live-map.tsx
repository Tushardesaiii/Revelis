import React, { useState, useMemo } from 'react';
import { View, ScrollView, Pressable, StyleSheet, Dimensions } from 'react-native';
import { Text } from '@/components/ui/AppText';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import * as haptics from '@/lib/haptics';
import { COLORS, GRADIENTS, TYPOGRAPHY, FONTS, SPACING, RADIUS } from '@/constants/theme';
import { SCREEN_PADDING } from '@/constants/layout';
import {
  GlassCard,
  GradientText,
  GradientButton,
  GlassBackButton,
  SafeAreaWrapper,
  Chip,
} from '@/components/ui';
import { ReveliLogo, IconSOS, IconLocation } from '@/components/icons';
import * as rs from '@/lib/responsive';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const MAP_HEIGHT = 420;

const FILTERS = ['All', 'Family', 'Premium', 'Near Me', 'Friends Going'] as const;

interface MapPin {
  id: string;
  label: string;
  energy: string;
  energyColor: string;
  tag: string;
  x: number;
  y: number;
}

const MAP_PINS: MapPin[] = [
  { id: '1', label: 'Shreeji Garba', energy: 'Filling Fast', energyColor: COLORS.warning, tag: 'Traditional', x: 0.3, y: 0.35 },
  { id: '2', label: 'Rajpath Club', energy: 'Calm', energyColor: COLORS.cyanGlow, tag: 'Folk Beats', x: 0.6, y: 0.55 },
  { id: '3', label: 'United Garba', energy: 'High Energy', energyColor: COLORS.danger, tag: 'Dance Focus', x: 0.75, y: 0.25 },
];

interface LiveEvent {
  name: string;
  area: string;
  energy: string;
  energyColor: string;
  status: string;
  distance: string;
  category: string;
}

const LIVE_EVENTS: LiveEvent[] = [
  { name: 'Rajpath Club Garba 2025', area: 'Thaltej', energy: '', energyColor: COLORS.textSecondary, status: 'Space to dance', distance: '1.2 km', category: 'Premium' },
  { name: 'Shreeji Garba Utsav', area: 'Navrangpura', energy: 'Filling Fast', energyColor: COLORS.warning, status: 'Getting busy', distance: '2.4 km', category: 'Family' },
  { name: 'United Garba Festival', area: 'SG Highway', energy: 'High Energy', energyColor: COLORS.danger, status: 'Packed and lively', distance: '3.1 km', category: 'Premium' },
  { name: 'Sanskruti Garba Night', area: 'Maninagar', energy: 'Calm', energyColor: COLORS.cyanGlow, status: 'Relaxed atmosphere', distance: '4.8 km', category: 'Family' },
];

export default function LiveMapScreen() {
  const router = useRouter();
  const [activeFilter, setActiveFilter] = useState<string>('All');
  const [selectedPin, setSelectedPin] = useState<MapPin | null>(MAP_PINS[0]);

  const filteredEvents = useMemo(() => {
    if (activeFilter === 'All' || activeFilter === 'Near Me' || activeFilter === 'Friends Going') {
      return LIVE_EVENTS;
    }
    return LIVE_EVENTS.filter((e) => e.category === activeFilter);
  }, [activeFilter]);

  return (
    <SafeAreaWrapper>
        {/* Title section */}
        <View style={styles.titleSection}>
          <View style={styles.titleRow}>
            <GlassBackButton onPress={() => router.back()} />
            <View style={styles.titleTextWrap}>
              <Text style={styles.title}>Live Garba Map</Text>
              <Text style={styles.subtitle}>See what's happening around you</Text>
            </View>
          </View>
        </View>

      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} bounces={false}>
        {/* Filter chips */}
        <View style={styles.topBar}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            showsVerticalScrollIndicator={false}
            bounces={false}
            contentContainerStyle={styles.filterRow}
          >
            {FILTERS.map((f) => (
              <Chip
                key={f}
                label={f}
                isSelected={activeFilter === f}
                onPress={() => {
                  setActiveFilter(f);
                }}
              />
            ))}
          </ScrollView>
        </View>

        {/* Map area */}
        <View style={styles.mapContainer}>
          <LinearGradient
            colors={['#0D0F14', '#141722', '#0D0F14']}
            style={styles.mapGradient}
          >
            {/* Grid lines for map feel */}
            {[0.15, 0.3, 0.45, 0.6, 0.75, 0.9].map((pos) => (
              <View
                key={`h-${pos}`}
                style={[
                  styles.mapGridLine,
                  { top: `${pos * 100}%`, width: '100%', height: rs.ms(1) },
                ]}
              />
            ))}
            {[0.15, 0.3, 0.45, 0.6, 0.75, 0.9].map((pos) => (
              <View
                key={`v-${pos}`}
                style={[
                  styles.mapGridLine,
                  { left: `${pos * 100}%`, height: '100%', width: rs.ms(1) },
                ]}
              />
            ))}

            {/* Neon-colored venue pins with energy labels */}
            {MAP_PINS.map((pin) => (
              <Pressable
                key={pin.id}
                onPress={() => {
                  haptics.tap();
                  setSelectedPin(pin);
                }}
                style={[
                  styles.pinContainer,
                  {
                    left: `${pin.x * 100}%`,
                    top: `${pin.y * 100}%`,
                  },
                ]}
                accessibilityRole="button"
                accessibilityLabel={`${pin.label}, ${pin.energy}`}
              >
                <View style={styles.pinGlow}>
                  <View style={[styles.pinDot, { backgroundColor: pin.energyColor }]} />
                </View>
                <View style={styles.pinLabel}>
                  <Text style={[styles.pinEnergy, { color: pin.energyColor }]}>
                    {pin.energy}
                  </Text>
                </View>
              </Pressable>
            ))}

            {/* SOS Float Button */}
            <Pressable
              style={styles.mapSOS}
              onPress={() => {
                haptics.tap();
                router.push('/safety');
              }}
              accessibilityRole="button"
              accessibilityLabel="Emergency SOS"
              accessibilityHint="Open safety center"
            >
              <IconSOS size={rs.ms(18)} color={COLORS.danger} />
            </Pressable>
          </LinearGradient>

          {/* Floating glass card over map with venue info */}
          {selectedPin && (
            <Animated.View entering={FadeInDown.duration(300)} style={styles.floatingCard}>
              <GlassCard hasBorder={false} borderRadius={RADIUS.card}>
                <View style={styles.floatingInner}>
                  <View style={styles.floatingInfo}>
                    <Text style={styles.floatingName}>{selectedPin.label}</Text>
                    <Text style={styles.floatingTag}>{selectedPin.tag}</Text>
                    <View style={[styles.energyBadge, { backgroundColor: `${selectedPin.energyColor}1A` }]}>
                      <View style={[styles.energyDot, { backgroundColor: selectedPin.energyColor }]} />
                      <Text style={[styles.energyText, { color: selectedPin.energyColor }]}>
                        {selectedPin.energy}
                      </Text>
                    </View>
                  </View>
                  <GradientButton
                    title="Navigate"
                    onPress={() => haptics.tap()}
                    size="sm"
                  />
                </View>
              </GlassCard>
            </Animated.View>
          )}
        </View>

        {/* Live Near You section */}
        <View style={styles.liveNearYouSection}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Live Near You</Text>
            <Pressable onPress={() => haptics.tap()}>
              <Text style={styles.viewAllLink}>View All</Text>
            </Pressable>
          </View>

          {filteredEvents.map((event, index) => (
            <Animated.View key={event.name} entering={FadeInDown.delay(index * 80).duration(300)}>
              <GlassCard hasBorder={false} borderRadius={RADIUS.card}>
                <View style={styles.eventRow}>
                  <View style={styles.eventInfo}>
                    <Text style={styles.eventName}>{event.name}</Text>
                    <Text style={styles.eventArea}>
                      {event.area}, Ahmedabad{' · '}{event.distance}
                    </Text>
                    {event.energy !== '' && (
                      <View style={[styles.energyBadge, { backgroundColor: `${event.energyColor}1A` }]}>
                        <View style={[styles.energyDot, { backgroundColor: event.energyColor }]} />
                        <Text style={[styles.energyText, { color: event.energyColor }]}>
                          {event.energy}
                        </Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.eventStatus}>{event.status}</Text>
                </View>
              </GlassCard>
            </Animated.View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaWrapper>
  );
}

const styles = StyleSheet.create({
  fullContainer: {
    flex: 1,
  },
  titleSection: {
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: SPACING.lg,
    paddingBottom: SPACING.md,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  titleTextWrap: {
    flex: 1,
  },
  title: {
    fontFamily: FONTS.semiBold,
    fontSize: rs.fs(28),
    lineHeight: rs.fs(36),
    color: COLORS.textPrimary,
  },
  subtitle: {
    fontFamily: FONTS.regular,
    fontSize: rs.fs(14),
    color: COLORS.textSecondary,
    marginTop: SPACING.xs,
  },
  topBar: {
    paddingHorizontal: SCREEN_PADDING,
  },
  filterRow: {
    gap: SPACING.sm,
    paddingBottom: SPACING.md,
  },
  mapContainer: {
    height: MAP_HEIGHT,
    overflow: 'hidden',
    borderRadius: RADIUS.card,
    marginHorizontal: SCREEN_PADDING,
    position: 'relative',
  },
  mapGradient: {
    flex: 1,
    position: 'relative',
  },
  mapGridLine: {
    position: 'absolute',
    backgroundColor: `${COLORS.stroke}30`,
  },
  pinContainer: {
    position: 'absolute',
    alignItems: 'center',
  },
  pinGlow: {
  },
  pinDot: {
    width: rs.ms(16),
    height: rs.ms(16),
    borderRadius: rs.ms(8),
    borderWidth: 3,
    borderColor: COLORS.appBlack,
  },
  pinLabel: {
    backgroundColor: COLORS.glassCard,
    borderRadius: RADIUS.chip,
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
    marginTop: rs.ms(4),
    alignItems: 'center',
  },
  pinEnergy: {
    ...TYPOGRAPHY.label,
    fontWeight: '700',
  },
  mapSOS: {
    position: 'absolute',
    top: SPACING.md,
    right: SPACING.md,
    width: rs.ms(44),
    height: rs.ms(44),
    borderRadius: rs.ms(22),
    backgroundColor: `${COLORS.danger}1A`,
    borderWidth: 1,
    borderColor: `${COLORS.danger}40`,
    justifyContent: 'center',
    alignItems: 'center',
  },
  floatingCard: {
    position: 'absolute',
    bottom: SPACING.md,
    left: SPACING.md,
    right: SPACING.md,
    zIndex: 10,
  },
  floatingInner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SPACING.lg,
  },
  floatingInfo: {
    flex: 1,
    gap: SPACING.xs,
  },
  floatingName: {
    ...TYPOGRAPHY.body,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  floatingTag: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
  },
  energyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs.ms(4),
    paddingHorizontal: SPACING.sm,
    paddingVertical: rs.ms(2),
    borderRadius: RADIUS.full,
    alignSelf: 'flex-start',
  },
  energyDot: {
    width: rs.ms(6),
    height: rs.ms(6),
    borderRadius: rs.ms(3),
  },
  energyText: {
    ...TYPOGRAPHY.label,
    fontWeight: '700',
  },
  liveNearYouSection: {
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: SPACING.xl,
    paddingBottom: SPACING.xxl,
    gap: SPACING.sm,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  sectionTitle: {
    fontFamily: FONTS.semiBold,
    fontSize: rs.fs(18),
    lineHeight: rs.fs(24),
    color: COLORS.textPrimary,
  },
  viewAllLink: {
    ...TYPOGRAPHY.body,
    color: COLORS.cyanGlow,
    fontWeight: '600',
  },
  eventRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SPACING.lg,
  },
  eventInfo: {
    flex: 1,
    gap: SPACING.xs,
  },
  eventName: {
    ...TYPOGRAPHY.body,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  eventArea: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
  },
  eventStatus: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    fontStyle: 'italic',
  },
});
