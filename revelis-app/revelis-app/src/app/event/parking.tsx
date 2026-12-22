import React, { useState, useCallback } from 'react';
import { View, ScrollView, Pressable, Image, StyleSheet } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInDown } from 'react-native-reanimated';
import * as haptics from '@/lib/haptics';
import { COLORS, GRADIENTS, TYPOGRAPHY, SPACING, RADIUS, EFFECTS } from '@/constants/theme';
import { SCREEN_PADDING } from '@/constants/layout';
import {
  ReveliLogo,
  IconLocation,
  IconCalendar,
  IconCheck,
  IconChevronRight,
  IconLock,
  IconHeart,
  IconClock,
  IconQR,
  IconParking,
} from '@/components/icons';
import SafeAreaWrapper from '@/components/ui/SafeAreaWrapper';
import GlassCard from '@/components/ui/GlassCard';
import GradientText from '@/components/ui/GradientText';
import GradientButton from '@/components/ui/GradientButton';
import GlassBackButton from '@/components/ui/GlassBackButton';
import { useBookingStore } from '@/stores/booking.store';
import * as rs from '@/lib/responsive';

// ─── Types ──────────────────────────────────────────────────────────────────

interface ParkingOption {
  id: string;
  name: string;
  walkTime: string;
  gateInfo: string;
  price: number;
  availability: 'high' | 'limited' | 'very-limited';
  availabilityLabel: string;
}

// ─── Data ───────────────────────────────────────────────────────────────────

const PARKING_OPTIONS: ParkingOption[] = [
  {
    id: 'standard',
    name: 'Standard Parking',
    walkTime: '5 min walk',
    gateInfo: 'Walk to Gate 3',
    price: 299,
    availability: 'high',
    availabilityLabel: 'High availability',
  },
  {
    id: 'valet',
    name: 'Valet Parking',
    walkTime: '1 min walk',
    gateInfo: 'Drop at Gate 1',
    price: 599,
    availability: 'limited',
    availabilityLabel: 'Limited spots',
  },
  {
    id: 'vip',
    name: 'VIP Parking',
    walkTime: '0 min walk',
    gateInfo: 'Closest to Gate 1',
    price: 799,
    availability: 'very-limited',
    availabilityLabel: 'Very limited',
  },
  {
    id: 'two-wheeler',
    name: 'Two Wheeler Parking',
    walkTime: '3 min walk',
    gateInfo: 'Designated bike zone',
    price: 99,
    availability: 'high',
    availabilityLabel: 'High availability',
  },
];

const AVAILABILITY_COLORS: Record<string, string> = {
  high: COLORS.success,
  limited: COLORS.warning,
  'very-limited': COLORS.danger,
};

// ─── Component ──────────────────────────────────────────────────────────────

export default function EventParkingScreen() {
  const { eventId } = useLocalSearchParams<{ eventId: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  // Only the action is needed here. Selecting it alone (instead of the whole
  // store) means this screen never re-renders on unrelated booking-state writes
  // — action refs are created once and stay stable.
  const setParking = useBookingStore((s) => s.setParking);

  const [selectedParking, setSelectedParking] = useState<string | null>(null);
  const [arrivalTime] = useState('6:30 PM');

  const handleSelect = useCallback((id: string) => {
    haptics.tap();
    setSelectedParking(id);
  }, []);

  const handleBook = useCallback(() => {
    if (!selectedParking) return;
    setParking(selectedParking);
    router.push({ pathname: '/event/checkout', params: { eventId } } as any);
  }, [selectedParking, router]);

  const selectedOption = PARKING_OPTIONS.find((p) => p.id === selectedParking);

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <View style={styles.header}>
        <GlassBackButton onPress={() => router.back()} />
        <View style={{ flex: 1 }} />
        <Pressable
          style={styles.headerIconBtn}
          accessibilityRole="button"
          accessibilityLabel="Save to favorites"
          hitSlop={{ top: rs.ms(10), bottom: rs.ms(10), left: rs.ms(10), right: rs.ms(10) }}
        >
          <IconHeart size={rs.ms(20)} color={COLORS.textPrimary} />
        </Pressable>
      </View>

      {/* ── Scrollable Content ─────────────────────────────────────────────── */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 140 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Title */}
        <Animated.View entering={FadeInDown.duration(400)}>
          <GradientText text="Reserve parking" style={styles.heroTitle} />
          <Text style={styles.heroSub}>Book your spot. Park stress free.</Text>
        </Animated.View>

        {/* ── Event Card ──────────────────────────────────────────────────── */}
        <Animated.View entering={FadeInDown.delay(80).duration(400)}>
          <GlassCard style={styles.eventCard}>
            <View style={styles.eventRow}>
              <View style={styles.eventImageWrap}>
                <LinearGradient
                  colors={[`${COLORS.neonPink}44`, `${COLORS.royalPurple}44`]}
                  style={styles.eventImagePlaceholder}
                >
                  <ReveliLogo size={rs.ms(28)} showGlow={false} />
                </LinearGradient>
              </View>
              <View style={styles.eventInfo}>
                <Text style={styles.eventTitle} numberOfLines={1} accessibilityRole="text">
                  Neon Garba Nights 2025
                </Text>
                <View style={styles.eventMetaRow}>
                  <IconLocation size={rs.ms(12)} color={COLORS.textSecondary} />
                  <Text style={styles.eventMetaText} numberOfLines={1}>
                    GMDC Ground, Ahmedabad
                  </Text>
                </View>
                <View style={styles.eventMetaRow}>
                  <IconCalendar size={rs.ms(12)} color={COLORS.textSecondary} />
                  <Text style={styles.eventMetaText}>Oct 2 - Oct 11, 2025</Text>
                </View>
              </View>
              <View style={styles.matchBadge} accessible accessibilityLabel="98 percent match">
                <Text style={styles.matchBadgeText}>98% Match</Text>
              </View>
            </View>
          </GlassCard>
        </Animated.View>

        {/* ── Venue Parking Map ────────────────────────────────────────────── */}
        <Animated.View entering={FadeInDown.delay(160).duration(400)}>
          <View style={styles.sectionRow}>
            <Text style={styles.sectionTitle} accessibilityRole="header">
              Venue parking map
            </Text>
            <Pressable
              style={styles.viewFullMapBtn}
              accessibilityRole="link"
              accessibilityLabel="View full map"
              hitSlop={{ top: rs.ms(8), bottom: rs.ms(8), left: rs.ms(8), right: rs.ms(8) }}
            >
              <Text style={styles.viewFullMapText}>View full map</Text>
              <IconChevronRight size={rs.ms(14)} color={COLORS.neonPink} />
            </Pressable>
          </View>

          <GlassCard style={styles.mapCard} hasBorder={false}>
            <View style={styles.mapContainer}>
              {/* Stage */}
              <View style={styles.mapStage}>
                <Text style={styles.mapStageLabel}>STAGE</Text>
              </View>

              {/* Gates row */}
              <View style={styles.mapGateRow}>
                <View style={styles.mapGate}>
                  <Text style={styles.mapGateLabel}>GATE 1</Text>
                </View>
                <View style={{ flex: 1 }} />
                <View style={styles.mapGate}>
                  <Text style={styles.mapGateLabel}>GATE 2</Text>
                </View>
              </View>

              {/* Parking zones */}
              <View style={styles.mapZoneRow}>
                <View style={[styles.mapZone, { backgroundColor: `${COLORS.electricBlue}22` }]}>
                  <Text style={[styles.mapZoneLabel, { color: COLORS.electricBlue }]}>Standard</Text>
                </View>
                <View style={[styles.mapZone, { backgroundColor: `${COLORS.royalPurple}22` }]}>
                  <Text style={[styles.mapZoneLabel, { color: COLORS.royalPurple }]}>VIP</Text>
                </View>
              </View>

              <View style={styles.mapZoneRow}>
                <View style={[styles.mapZone, { backgroundColor: `${COLORS.warning}22` }]}>
                  <Text style={[styles.mapZoneLabel, { color: COLORS.warning }]}>Valet</Text>
                </View>
                <View style={[styles.mapZone, { backgroundColor: `${COLORS.success}22` }]}>
                  <Text style={[styles.mapZoneLabel, { color: COLORS.success }]}>2-Wheeler</Text>
                </View>
              </View>
            </View>
          </GlassCard>
        </Animated.View>

        {/* ── Choose Your Parking ──────────────────────────────────────────── */}
        <Text style={styles.sectionTitle} accessibilityRole="header">
          Choose your parking
        </Text>

        {PARKING_OPTIONS.map((option, idx) => {
          const isSelected = selectedParking === option.id;
          const tagColor = AVAILABILITY_COLORS[option.availability];

          return (
            <Animated.View
              key={option.id}
              entering={FadeInDown.delay(240 + idx * 70).duration(400)}
            >
              <Pressable
                onPress={() => handleSelect(option.id)}
                accessibilityRole="radio"
                accessibilityLabel={`${option.name}, ${option.walkTime}, ${option.gateInfo}, ${option.price} rupees, ${option.availabilityLabel}`}
                accessibilityState={{ selected: isSelected }}
              >
                <GlassCard
                  style={styles.parkingCard}
                  borderColors={isSelected ? [...GRADIENTS.neonBorder] : [COLORS.stroke, COLORS.stroke]}
                >
                  <View style={styles.parkingRow}>
                    {/* Radio */}
                    <View style={[styles.radioOuter, isSelected && styles.radioOuterActive]}>
                      {isSelected && <View style={styles.radioInner} />}
                    </View>

                    {/* Info */}
                    <View style={styles.parkingInfo}>
                      <Text style={styles.parkingName}>{option.name}</Text>
                      <Text style={styles.parkingWalk}>
                        {option.walkTime} &middot; {option.gateInfo}
                      </Text>
                      <View style={[styles.availTag, { backgroundColor: `${tagColor}1A` }]}>
                        <View style={[styles.availDot, { backgroundColor: tagColor }]} />
                        <Text style={[styles.availTagText, { color: tagColor }]}>
                          {option.availabilityLabel}
                        </Text>
                      </View>
                    </View>

                    {/* Price */}
                    <Text style={styles.parkingPrice}>{`₹${option.price}`}</Text>
                  </View>
                </GlassCard>
              </Pressable>
            </Animated.View>
          );
        })}

        {/* ── Arrival Time ─────────────────────────────────────────────────── */}
        <Text style={styles.sectionTitle} accessibilityRole="header">
          Arrival time
        </Text>
        <Animated.View entering={FadeInDown.delay(560).duration(400)}>
          <GlassCard style={styles.arrivalCard}>
            <Text style={styles.arrivalLabel}>Choose when you plan to arrive</Text>
            <View style={styles.arrivalTimeRow}>
              <IconClock size={rs.ms(18)} color={COLORS.neonPink} />
              <Text style={styles.arrivalTimeValue}>{arrivalTime}</Text>
            </View>
          </GlassCard>
        </Animated.View>

        {/* ── Info Note ────────────────────────────────────────────────────── */}
        <Animated.View entering={FadeInDown.delay(640).duration(400)}>
          <GlassCard style={styles.noteCard} hasBorder={false}>
            <View style={styles.noteRow}>
              <IconQR size={rs.ms(20)} color={COLORS.cyanGlow} />
              <Text style={styles.noteText}>
                Your parking QR will work with your event ticket. Show both at entry for seamless access.
              </Text>
            </View>
          </GlassCard>
        </Animated.View>
      </ScrollView>

      {/* ── Bottom CTA Bar ──────────────────────────────────────────────────── */}
      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + SPACING.md }]}>
        <LinearGradient
          colors={['transparent', COLORS.appBlack]}
          style={styles.bottomGradient}
          pointerEvents="none"
        />
        <View style={styles.ctaContainer}>
          <GradientButton
            title="Book Parking"
            onPress={handleBook}
            size="lg"
            fullWidth
            disabled={!selectedParking}
          />
          <Text style={styles.ctaSubtext}>
            Starting {'₹'}99 {'>'}
          </Text>
        </View>

        {/* Footer trust line */}
        <View style={styles.footerRow}>
          <IconLock size={rs.ms(12)} color={COLORS.mutedText} />
          <Text style={styles.footerText}>Secure booking</Text>
          <Text style={styles.footerDot}>&middot;</Text>
          <Text style={styles.footerText}>Easy cancellation</Text>
          <Text style={styles.footerDot}>&middot;</Text>
          <Text style={styles.footerText}>24x7 support</Text>
        </View>
      </View>
    </View>
  );
}

// ─── Styles ─────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.appBlack,
  },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SCREEN_PADDING,
    height: rs.ms(56),
  },
  headerIconBtn: {
    width: rs.ms(40),
    height: rs.ms(40),
    borderRadius: rs.ms(12),
    backgroundColor: EFFECTS.glassFill,
    borderWidth: 1,
    borderColor: COLORS.stroke,
    justifyContent: 'center',
    alignItems: 'center',
  },

  // Scroll
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: SCREEN_PADDING,
  },

  // Hero
  heroTitle: {
    ...TYPOGRAPHY.sectionTitle,
  },
  heroSub: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
    marginTop: SPACING.xs,
    marginBottom: SPACING.xl,
  },

  // Event Card
  eventCard: {
    padding: SPACING.lg,
    marginBottom: SPACING.xl,
  },
  eventRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  eventImageWrap: {
    width: rs.ms(56),
    height: rs.ms(56),
    borderRadius: rs.ms(14),
    overflow: 'hidden',
    marginRight: SPACING.md,
  },
  eventImagePlaceholder: {
    width: rs.ms(56),
    height: rs.ms(56),
    justifyContent: 'center',
    alignItems: 'center',
  },
  eventInfo: {
    flex: 1,
    marginRight: SPACING.sm,
  },
  eventTitle: {
    ...TYPOGRAPHY.body,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: rs.ms(2),
  },
  eventMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs.ms(4),
    marginTop: rs.ms(2),
  },
  eventMetaText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
  },
  matchBadge: {
    backgroundColor: `${COLORS.success}26`,
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.chip,
    alignSelf: 'flex-start',
  },
  matchBadgeText: {
    ...TYPOGRAPHY.label,
    fontWeight: '600',
    color: COLORS.success,
  },

  // Section
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.lg,
    marginTop: SPACING.sm,
  },
  sectionTitle: {
    ...TYPOGRAPHY.title,
    color: COLORS.textPrimary,
    marginBottom: SPACING.lg,
    marginTop: SPACING.sm,
  },
  viewFullMapBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs.ms(2),
  },
  viewFullMapText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.neonPink,
    fontWeight: '600',
  },

  // Map
  mapCard: {
    padding: SPACING.lg,
    marginBottom: SPACING.xl,
    backgroundColor: COLORS.glassCard,
    borderRadius: RADIUS.card,
  },
  mapContainer: {
    gap: SPACING.sm,
  },
  mapStage: {
    height: rs.ms(36),
    backgroundColor: `${COLORS.neonPink}22`,
    borderRadius: rs.ms(8),
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: `${COLORS.neonPink}44`,
  },
  mapStageLabel: {
    ...TYPOGRAPHY.label,
    fontWeight: '700',
    color: COLORS.neonPink,
    letterSpacing: 2,
  },
  mapGateRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  mapGate: {
    height: rs.ms(28),
    paddingHorizontal: SPACING.md,
    backgroundColor: `${COLORS.mutedText}22`,
    borderRadius: rs.ms(6),
    justifyContent: 'center',
    alignItems: 'center',
  },
  mapGateLabel: {
    ...TYPOGRAPHY.label,
    fontWeight: '600',
    color: COLORS.mutedText,
    letterSpacing: 1,
  },
  mapZoneRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  mapZone: {
    flex: 1,
    height: rs.ms(48),
    borderRadius: rs.ms(8),
    justifyContent: 'center',
    alignItems: 'center',
  },
  mapZoneLabel: {
    ...TYPOGRAPHY.caption,
    fontWeight: '600',
  },

  // Parking Cards
  parkingCard: {
    padding: SPACING.lg,
    marginBottom: SPACING.md,
  },
  parkingRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  radioOuter: {
    width: rs.ms(22),
    height: rs.ms(22),
    borderRadius: rs.ms(11),
    borderWidth: 2,
    borderColor: COLORS.stroke,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SPACING.md,
  },
  radioOuterActive: {
    borderColor: COLORS.neonPink,
  },
  radioInner: {
    width: rs.ms(10),
    height: rs.ms(10),
    borderRadius: rs.ms(5),
    backgroundColor: COLORS.neonPink,
  },
  parkingInfo: {
    flex: 1,
  },
  parkingName: {
    ...TYPOGRAPHY.body,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  parkingWalk: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    marginTop: rs.ms(2),
  },
  availTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs.ms(4),
    alignSelf: 'flex-start',
    paddingHorizontal: SPACING.sm,
    paddingVertical: rs.ms(2),
    borderRadius: RADIUS.chip,
    marginTop: SPACING.xs,
  },
  availDot: {
    width: rs.ms(6),
    height: rs.ms(6),
    borderRadius: rs.ms(3),
  },
  availTagText: {
    ...TYPOGRAPHY.label,
    fontWeight: '600',
  },
  parkingPrice: {
    ...TYPOGRAPHY.body,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },

  // Arrival
  arrivalCard: {
    padding: SPACING.lg,
    marginBottom: SPACING.lg,
  },
  arrivalLabel: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    marginBottom: SPACING.md,
  },
  arrivalTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  arrivalTimeValue: {
    ...TYPOGRAPHY.title,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },

  // Note
  noteCard: {
    padding: SPACING.lg,
    backgroundColor: COLORS.glassCard,
    borderRadius: RADIUS.card,
    marginBottom: SPACING.xxl,
  },
  noteRow: {
    flexDirection: 'row',
    gap: SPACING.md,
  },
  noteText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    flex: 1,
    lineHeight: rs.fs(18),
  },

  // Bottom CTA
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: SPACING.md,
    backgroundColor: COLORS.appBlack,
  },
  bottomGradient: {
    position: 'absolute',
    top: rs.ms(-40),
    left: 0,
    right: 0,
    height: rs.ms(40),
  },
  ctaContainer: {
    alignItems: 'center',
  },
  ctaSubtext: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    marginTop: SPACING.xs,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.xs,
    marginTop: SPACING.md,
  },
  footerText: {
    ...TYPOGRAPHY.label,
    color: COLORS.mutedText,
  },
  footerDot: {
    ...TYPOGRAPHY.label,
    color: COLORS.mutedText,
  },
});
