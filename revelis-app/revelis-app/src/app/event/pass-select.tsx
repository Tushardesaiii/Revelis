import React, { useState, useCallback, useMemo, useEffect } from 'react';
import { View, ScrollView, Pressable, Image, StyleSheet } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withRepeat,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import * as haptics from '@/lib/haptics';
import { COLORS, GRADIENTS, TYPOGRAPHY, SPACING, RADIUS, EFFECTS, FONTS, HOLO_SHIMMER } from '@/constants/theme';
import { SCREEN_PADDING } from '@/constants/layout';
import { SafeAreaWrapper, GlassCard, ShimmerBorder, ScreenHeader, GradientButton } from '@/components/ui';
import {
  IconBack,
  ReveliLogo,
  IconCheck,
  IconChevronRight,
  IconPlus,
  IconMinus,
  IconLocation,
  IconCalendar,
  IconLock,
} from '@/components/icons';
import { useBookingStore } from '@/stores/booking.store';
import { useEvent } from '@/features/events';
import { eventService } from '@/services';
import { PassSelectSkeleton } from '@/components/skeletons';
import { useDelayedLoading } from '@/hooks/useDelayedLoading';
import { ticketPersonsLabel } from '@/lib/tickets';
import { Users } from 'lucide-react-native';
import type { PassType } from '@/types';
import * as rs from '@/lib/responsive';

/* ─── PASS DATA ──────────────────────────────────────────────────────── */

interface PassConfig {
  id: string;
  name: string;
  price: number;
  priceUnit: string;
  description: string;
  perks: string[];
  saveBadge?: string;
  maxQty: number;
  available: number;
  total?: number;
  persons: number;
}

// Real ticket types from the backend are adapted to the card's shape; the UI is
// unchanged. `maxQty` is capped at the live availability so a buyer can never
// select more than is in stock (the backend would reject it as sold out).
function toPassConfig(p: PassType): PassConfig {
  const perOrderCap = p.maxQuantity > 0 ? p.maxQuantity : 10;
  return {
    id: p.id,
    name: p.name,
    price: p.price,
    priceUnit: '',
    description: p.description,
    perks: p.perks,
    available: p.available,
    total: p.total,
    persons: p.persons ?? 1,
    maxQty: Math.max(0, Math.min(perOrderCap, p.available)),
  };
}

/* ─── QUANTITY SELECTOR ──────────────────────────────────────────────── */

function QuantitySelector({
  value,
  max,
  onIncrement,
  onDecrement,
}: {
  value: number;
  max: number;
  onIncrement: () => void;
  onDecrement: () => void;
}) {
  return (
    <View style={styles.qtyRow}>
      <Pressable
        onPress={onDecrement}
        style={[styles.qtyBtn, value === 0 && styles.qtyBtnDisabled]}
        disabled={value === 0}
        accessibilityRole="button"
        accessibilityLabel={`Decrease quantity, current ${value}`}
        accessibilityState={{ disabled: value === 0 }}
      >
        <IconMinus size={rs.ms(16)} color={value === 0 ? COLORS.mutedText : COLORS.textPrimary} />
      </Pressable>
      <Text
        style={styles.qtyValue}
        accessibilityLabel={`Quantity: ${value}`}
        accessibilityRole="text"
      >
        {value}
      </Text>
      <Pressable
        onPress={onIncrement}
        style={[styles.qtyBtn, value >= max && styles.qtyBtnDisabled]}
        disabled={value >= max}
        accessibilityRole="button"
        accessibilityLabel={`Increase quantity, maximum ${max}`}
        accessibilityState={{ disabled: value >= max }}
      >
        <IconPlus size={rs.ms(16)} color={value >= max ? COLORS.mutedText : COLORS.textPrimary} />
      </Pressable>
    </View>
  );
}

/* ─── STORY GRADIENT ─────────────────────────────────────────────────── */
const STORY_GRADIENT = ['#FF4FA3', '#A35CFF', '#4B54FF'] as const;

/* ─── SHIMMER DATE CHIP ──────────────────────────────────────────────── */
// Selected date chip — same rotating shimmer border as the onboarding "Get Started" button
const CHIP_W = 68;
const CHIP_H = 84;
const CHIP_DIAG = Math.ceil(Math.sqrt(CHIP_W * CHIP_W + CHIP_H * CHIP_H)) + 8;
// Holographic shimmer border — same treatment as the "Add" button (holo).
const CHIP_BORDER_COLORS = HOLO_SHIMMER;

function ShimmerDateChip({
  dayName,
  day,
  month,
}: {
  dayName: string;
  day: string;
  month: string;
}) {
  const rotation = useSharedValue(0);

  useEffect(() => {
    rotation.value = withRepeat(
      withTiming(360, { duration: 3000, easing: Easing.linear }),
      -1,
      false,
    );
  }, []);

  const spinStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.value}deg` }],
  }));

  return (
    <View style={styles.chipClip}>
      <Animated.View style={[styles.chipRotatingWrap, spinStyle]}>
        <LinearGradient
          colors={CHIP_BORDER_COLORS}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ width: CHIP_DIAG, height: CHIP_DIAG }}
        />
      </Animated.View>
      <View style={styles.chipInnerSelected}>
        <Text style={styles.dateChipDayNameSelected}>{dayName}</Text>
        <Text style={styles.dateChipDateTextSelected}>{day}</Text>
        <Text style={styles.dateChipMonthSelected}>{month}</Text>
      </View>
    </View>
  );
}

/* ─── PASS CARD ──────────────────────────────────────────────────────── */

function PassCard({
  pass,
  quantity,
  onIncrement,
  onDecrement,
  index,
}: {
  pass: PassConfig;
  quantity: number;
  onIncrement: () => void;
  onDecrement: () => void;
  index: number;
}) {
  const isSelected = quantity > 0;
  const soldOut = pass.available <= 0 || pass.maxQty <= 0;
  // Show how many people this ticket admits (organizer-set — Couple = 2, etc.).
  const personsText = ticketPersonsLabel(pass.persons);

  const content = (
    <>
      <View style={styles.passHeader}>
        <View style={styles.passHeaderLeft}>
          <Text
            style={styles.passName}
            accessibilityRole="header"
          >
            {pass.name}
          </Text>
          <Text style={styles.passPrice}>
            ₹{pass.price.toLocaleString('en-IN')}
            <Text style={styles.passPriceUnit}>{pass.priceUnit}</Text>
          </Text>
          <View style={styles.availRow}>
            <Users size={rs.ms(13)} color={COLORS.neonPink} strokeWidth={2.25} />
            <Text style={styles.availText}>{personsText}</Text>
          </View>
        </View>

        {soldOut ? (
          <View style={styles.soldOutPill} accessibilityRole="text" accessibilityLabel={`${pass.name} is sold out`}>
            <Text style={styles.soldOutPillText}>Sold Out</Text>
          </View>
        ) : quantity === 0 ? (
          <GradientButton
            title="Add"
            onPress={onIncrement}
            size="sm"
            holo
            shimmer
          />
        ) : (
          <QuantitySelector
            value={quantity}
            max={pass.maxQty}
            onIncrement={onIncrement}
            onDecrement={onDecrement}
          />
        )}
      </View>

      <View style={styles.passIncludes}>
        {pass.perks.map((perk) => (
          <View key={perk} style={styles.perkRow}>
            <View style={styles.perkDot} />
            <Text style={styles.perkText}>{perk}</Text>
          </View>
        ))}
      </View>
    </>
  );

  return (
    <Animated.View entering={FadeInDown.delay(200 + index * 80).duration(400)}>
      {isSelected ? (
        <ShimmerBorder
          style={styles.passCardShimmer}
          borderRadius={RADIUS.card}
          innerColor={COLORS.glassCard}
          innerStyle={styles.passInner}
        >
          {content}
        </ShimmerBorder>
      ) : (
        <GlassCard
          hasBorder={false}
          style={[styles.passCard, styles.passCardDefault, soldOut && styles.passCardSoldOut]}
        >
          {content}
        </GlassCard>
      )}
    </Animated.View>
  );
}

/* ─── MAIN SCREEN ────────────────────────────────────────────────────── */

export default function EventPassSelectScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { eventId } = useLocalSearchParams<{ eventId: string }>();
  // Only actions are needed here. Selecting them individually (instead of the
  // whole store) means this screen never re-renders on unrelated booking-state
  // writes — action refs are created once and stay stable.
  // NB: the store action is aliased to `setBookingDate` because this component
  // already has a local `setSelectedDate` from useState.
  const clearBooking = useBookingStore((s) => s.clearBooking);
  const removePass = useBookingStore((s) => s.removePass);
  const selectPass = useBookingStore((s) => s.selectPass);
  const setBookingDate = useBookingStore((s) => s.setSelectedDate);
  const { data: currentEvent } = useEvent(eventId);

  // Bookable passes for this event, loaded from the backend.
  const [passConfigs, setPassConfigs] = useState<PassConfig[]>([]);
  const [passesLoading, setPassesLoading] = useState(true);
  // Skeleton for the first pass load; the delayed gate skips it for fast loads.
  const showPassSkeleton = useDelayedLoading(passesLoading && passConfigs.length === 0);

  useEffect(() => {
    let active = true;
    if (!eventId) {
      setPassesLoading(false);
      return;
    }
    setPassesLoading(true);
    eventService
      .getEventPasses(eventId)
      .then((passes) => {
        if (active) setPassConfigs(passes.map(toPassConfig));
      })
      .catch(() => {
        if (active) setPassConfigs([]);
      })
      .finally(() => {
        if (active) setPassesLoading(false);
      });
    return () => {
      active = false;
    };
  }, [eventId]);

  // The real, organizer-defined dates this event runs (from the backend). Each
  // is a distinct occurrence the buyer can pick; the first is selected by default.
  const eventDates = useMemo(() => {
    const list = currentEvent?.dates ?? [];
    const src = list.length
      ? list
      : currentEvent?.startDate
        ? [{ id: '', startDateTime: currentEvent.startDate, endDateTime: currentEvent.endDate }]
        : [];
    return src.map((d, i) => {
      const dt = new Date(d.startDateTime);
      const valid = !Number.isNaN(dt.getTime());
      return {
        // Stable key for local state; the backend id (may be '') is what we send.
        key: d.id || `d${i}`,
        backendId: d.id || null,
        iso: d.startDateTime,
        dayName: valid ? dt.toLocaleDateString('en-US', { weekday: 'short' }) : '',
        day: valid ? dt.getDate().toString() : '',
        month: valid ? dt.toLocaleDateString('en-US', { month: 'short' }) : '',
        timeLabel: valid
          ? dt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })
          : '',
      };
    });
  }, [currentEvent]);

  // Selected occurrence, keyed by `key`. Defaults to the first date once loaded.
  const [selectedDate, setSelectedDate] = useState<string>('');

  const [quantitiesByDate, setQuantitiesByDate] = useState<Record<string, Record<string, number>>>({});

  const quantities = useMemo<Record<string, number>>(() => {
    return quantitiesByDate[selectedDate] || {};
  }, [quantitiesByDate, selectedDate]);

  // Clear booking store on mount.
  useEffect(() => {
    clearBooking();
  }, []);

  // Once dates load, default to the first one and push it to the booking store.
  useEffect(() => {
    if (selectedDate || eventDates.length === 0) return;
    const first = eventDates[0];
    setSelectedDate(first.key);
    setBookingDate(first.iso, first.backendId);
  }, [eventDates, selectedDate, setBookingDate]);

  const handleDateChange = useCallback((key: string) => {
    haptics.tap();
    const occ = eventDates.find((d) => d.key === key);
    setSelectedDate(key);
    clearBooking();
    setBookingDate(occ?.iso ?? null, occ?.backendId ?? null);

    const activeQtys = quantitiesByDate[key] || {};
    Object.entries(activeQtys).forEach(([passId, qty]) => {
      if (qty > 0) {
        selectPass(passId, qty);
      }
    });
  }, [eventDates, quantitiesByDate, clearBooking, setBookingDate, selectPass]);

  const handleIncrement = useCallback((id: string, max: number) => {
    haptics.tap();
    const currentQty = quantitiesByDate[selectedDate]?.[id] || 0;
    const newQty = Math.min(currentQty + 1, max);
    
    selectPass(id, newQty);
    
    setQuantitiesByDate((prev) => ({
      ...prev,
      [selectedDate]: {
        ...(prev[selectedDate] || {}),
        [id]: newQty,
      },
    }));
  }, [selectedDate, quantitiesByDate, selectPass]);

  const handleDecrement = useCallback((id: string) => {
    haptics.tap();
    const currentQty = quantitiesByDate[selectedDate]?.[id] || 0;
    const newQty = Math.max(currentQty - 1, 0);
    
    if (newQty === 0) {
      removePass(id);
    } else {
      selectPass(id, newQty);
    }
    
    setQuantitiesByDate((prev) => ({
      ...prev,
      [selectedDate]: {
        ...(prev[selectedDate] || {}),
        [id]: newQty,
      },
    }));
  }, [selectedDate, quantitiesByDate, removePass, selectPass]);

  const totalPasses = useMemo(
    () => Object.values(quantities).reduce((a, b) => a + b, 0),
    [quantities],
  );

  const totalAmount = useMemo(
    () =>
      passConfigs.reduce((sum, p) => sum + p.price * (quantities[p.id] || 0), 0),
    [passConfigs, quantities],
  );

  const handleContinue = useCallback(() => {
    if (totalPasses === 0) return;
    router.push({
      pathname: '/event/checkout',
      params: { eventId },
    });
  }, [totalPasses, eventId, router]);

  const handleViewDetails = useCallback(() => {
    if (eventId) {
      router.push({ pathname: '/event/[id]', params: { id: eventId } });
    }
  }, [eventId, router]);

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {/* Header */}
      <ScreenHeader
        title="Select passes"
        onBack={() => router.back()}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Date Selection */}
        <Animated.View entering={FadeInDown.delay(150).duration(400)} style={styles.dateSelectorSection}>
          <Text style={styles.sectionTitle} accessibilityRole="header">
            Select date
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.datesScroll}
          >
            {eventDates.map((item) => {
              const isSelected = selectedDate === item.key;
              return (
                <Pressable
                  key={item.key}
                  onPress={() => {
                    handleDateChange(item.key);
                  }}
                  style={styles.dateChipOuter}
                >
                  {isSelected ? (
                    <ShimmerDateChip
                      dayName={item.dayName}
                      day={item.day}
                      month={item.month}
                    />
                  ) : (
                    <View style={styles.dateChipDefault}>
                      <Text style={styles.dateChipDayName}>{item.dayName}</Text>
                      <Text style={styles.dateChipDateText}>{item.day}</Text>
                      <Text style={styles.dateChipMonth}>{item.month}</Text>
                    </View>
                  )}
                </Pressable>
              );
            })}
          </ScrollView>
        </Animated.View>

        {/* Choose Passes Section */}
        <Text style={styles.sectionTitle} accessibilityRole="header">
          Choose your passes
        </Text>

        {passesLoading ? (
          // During the brief anti-flicker window the gate returns false, so we
          // render nothing until it's clear the load is slow enough to warrant
          // a skeleton — never the "no passes" text while still loading.
          showPassSkeleton ? <PassSelectSkeleton count={3} /> : null
        ) : passConfigs.length === 0 ? (
          <Text style={styles.passStatusText}>
            No passes are available for this event yet.
          </Text>
        ) : (
          passConfigs.map((pass, idx) => (
            <PassCard
              key={pass.id}
              pass={pass}
              quantity={quantities[pass.id] || 0}
              onIncrement={() => handleIncrement(pass.id, pass.maxQty)}
              onDecrement={() => handleDecrement(pass.id)}
              index={idx}
            />
          ))
        )}

        {/* Bottom Spacer */}
        <View style={{ height: rs.ms(160) }} />
      </ScrollView>

      {/* Sticky Bottom Bar */}
      {totalPasses > 0 && (
        <View style={[styles.bottomBar, { paddingBottom: insets.bottom + SPACING.sm }]}>
          <View style={styles.bottomContent}>
            <View style={styles.bottomLeftCol}>
              <Text style={styles.bottomTotalAmount} numberOfLines={1}>
                ₹{totalAmount.toLocaleString('en-IN')}
              </Text>
              <Text style={styles.bottomPassCount} numberOfLines={1}>
                {totalPasses} {totalPasses === 1 ? 'Pass' : 'Passes'} selected
              </Text>
            </View>
            <View style={styles.bottomRightCol}>
              <GradientButton
                title="Continue"
                onPress={handleContinue}
                size="md"
                icon={<IconChevronRight size={rs.ms(16)} color={COLORS.textPrimary} />}
                holo
                shimmer
              />
            </View>
          </View>

          {/* Security Footer */}
          <View style={styles.securityFooter}>
            <IconLock size={rs.ms(12)} color={COLORS.mutedText} />
            <Text style={styles.securityText}>
              Secure payments · 100% safe booking
            </Text>
          </View>
        </View>
      )}
    </View>
  );
}

/* ─── STYLES ─────────────────────────────────────────────────────────── */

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

  /* Page Title */
  pageTitle: {
    ...TYPOGRAPHY.sectionTitle,
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
  },
  pageSubtitle: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
    marginBottom: SPACING.xl,
  },

  /* Event Summary Card */
  eventCard: {
    padding: SPACING.md,
    marginBottom: SPACING.xl,
  },
  eventRow: {
    flexDirection: 'row',
    gap: SPACING.md,
  },
  eventImage: {
    width: rs.ms(72),
    height: rs.ms(72),
    borderRadius: RADIUS.card - 8,
  },
  eventInfo: {
    flex: 1,
    gap: rs.ms(3),
  },
  eventTitle: {
    ...TYPOGRAPHY.body,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  eventMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs.ms(4),
  },
  eventMetaText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
  },
  eventPrice: {
    ...TYPOGRAPHY.caption,
    fontWeight: '700',
    color: COLORS.neonPink,
    marginTop: rs.ms(2),
  },
  viewDetailsLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: SPACING.md,
    paddingTop: SPACING.md,
    borderTopWidth: 1,
    borderTopColor: COLORS.stroke,
    gap: rs.ms(4),
  },
  viewDetailsText: {
    ...TYPOGRAPHY.caption,
    fontWeight: '600',
    color: COLORS.neonPink,
  },

  /* Section */
  sectionTitle: {
    fontFamily: FONTS.semiBold,
    fontSize: rs.fs(20),
    color: COLORS.textPrimary,
    marginBottom: SPACING.lg,
    marginTop: SPACING.sm,
  },
  dateSelectorSection: {
    marginBottom: SPACING.xl,
  },
  passStatusText: {
    ...TYPOGRAPHY.body,
    color: COLORS.textSecondary,
    paddingVertical: SPACING.xl,
    textAlign: 'center',
  },
  datesScroll: {
    gap: SPACING.sm,
    paddingVertical: SPACING.xs,
  },
  dateChipOuter: {
    width: rs.ms(68),
    height: rs.ms(84),
  },
  chipClip: {
    width: CHIP_W,
    height: CHIP_H,
    borderRadius: RADIUS.card - 10,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipRotatingWrap: {
    position: 'absolute',
    width: CHIP_DIAG,
    height: CHIP_DIAG,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipInnerSelected: {
    width: CHIP_W - 3,
    height: CHIP_H - 3,
    backgroundColor: COLORS.deepSurface,
    borderRadius: RADIUS.card - 11,
    alignItems: 'center',
    justifyContent: 'center',
    gap: rs.ms(2),
  },
  dateChipDefault: {
    flex: 1,
    backgroundColor: COLORS.glassCard,
    borderRadius: RADIUS.card - 10,
    borderWidth: 1,
    borderColor: COLORS.stroke,
    alignItems: 'center',
    justifyContent: 'center',
    gap: rs.ms(2),
  },
  dateChipDayName: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  dateChipDayNameSelected: {
    ...TYPOGRAPHY.caption,
    color: '#FFFFFF',
    fontWeight: '600',
  },
  dateChipDateText: {
    ...TYPOGRAPHY.body,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  dateChipDateTextSelected: {
    ...TYPOGRAPHY.body,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  dateChipMonth: {
    ...TYPOGRAPHY.label,
    color: COLORS.mutedText,
  },
  dateChipMonthSelected: {
    ...TYPOGRAPHY.label,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },

  /* Pass Card */
  passCard: {
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    marginBottom: SPACING.xl,
    borderWidth: 1,
  },
  passCardDefault: {
    borderColor: COLORS.stroke,
  },
  passCardSoldOut: {
    opacity: 0.55,
  },
  soldOutHint: {
    ...TYPOGRAPHY.caption,
    color: COLORS.mutedText,
    fontWeight: '600',
    marginTop: rs.ms(2),
  },
  lowStockHint: {
    ...TYPOGRAPHY.caption,
    color: COLORS.neonPink,
    fontWeight: '600',
    marginTop: rs.ms(2),
  },
  availRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs.ms(6),
    marginTop: rs.ms(4),
  },
  availText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.neonPink,
    fontWeight: '600',
  },
  soldOutPill: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.chip,
    backgroundColor: COLORS.deepSurface,
    borderWidth: 1,
    borderColor: COLORS.stroke,
  },
  soldOutPillText: {
    ...TYPOGRAPHY.caption,
    fontWeight: '700',
    color: COLORS.mutedText,
  },
  passCardShimmer: {
    marginBottom: SPACING.xl,
  },
  passInner: {
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
  },
  passHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: SPACING.md,
  },
  passHeaderLeft: {
    flex: 1,
    gap: rs.ms(2),
  },
  passName: {
    ...TYPOGRAPHY.body,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  passPrice: {
    ...TYPOGRAPHY.title,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  passPriceUnit: {
    ...TYPOGRAPHY.caption,
    fontWeight: '400',
    color: COLORS.mutedText,
  },
  passDesc: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    marginTop: SPACING.xs,
  },
  saveBadge: {
    backgroundColor: `${COLORS.success}1A`,
    paddingHorizontal: SPACING.sm,
    paddingVertical: rs.ms(2),
    borderRadius: RADIUS.chip,
  },
  saveBadgeText: {
    ...TYPOGRAPHY.label,
    color: COLORS.success,
    fontWeight: '600',
  },

  /* Includes / Perks */
  passIncludes: {
    marginTop: SPACING.md,
    gap: SPACING.xs,
  },
  includesLabel: {
    ...TYPOGRAPHY.label,
    color: COLORS.mutedText,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: rs.ms(2),
  },
  perkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  perkDot: {
    width: rs.ms(4),
    height: rs.ms(4),
    borderRadius: rs.ms(2),
    backgroundColor: COLORS.textSecondary,
  },
  perkText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
  },

  /* Pass Footer */
  passFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    marginTop: SPACING.lg,
    paddingTop: SPACING.md,
    borderTopWidth: 1,
    borderTopColor: COLORS.stroke,
  },

  /* Quantity Selector */
  qtyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.lg,
  },
  qtyBtn: {
    width: rs.ms(36),
    height: rs.ms(36),
    borderRadius: rs.ms(18),
    backgroundColor: COLORS.deepSurface,
    borderWidth: 1,
    borderColor: COLORS.stroke,
    justifyContent: 'center',
    alignItems: 'center',
  },
  qtyBtnDisabled: {
    opacity: 0.4,
  },
  qtyValue: {
    ...TYPOGRAPHY.body,
    fontWeight: '700',
    color: COLORS.textPrimary,
    minWidth: rs.ms(20),
    textAlign: 'center',
  },

  /* Zone Map */
  zoneCard: {
    padding: SPACING.lg,
    marginBottom: SPACING.xl,
  },
  venueMap: {
    gap: SPACING.sm,
    marginBottom: SPACING.md,
  },
  stageArea: {
    height: rs.ms(42),
    backgroundColor: `${COLORS.neonPink}33`,
    borderRadius: RADIUS.card - 16,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: `${COLORS.neonPink}55`,
  },
  stageLabel: {
    ...TYPOGRAPHY.label,
    fontWeight: '700',
    color: COLORS.neonPink,
    letterSpacing: 2,
  },
  zoneGridRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  zoneBlock: {
    flex: 1,
    height: rs.ms(56),
    borderRadius: RADIUS.card - 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  zoneBlockLabel: {
    ...TYPOGRAPHY.label,
    fontWeight: '700',
    letterSpacing: 1,
  },

  /* View Map Link */
  viewMapLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: rs.ms(4),
    marginBottom: SPACING.lg,
    paddingBottom: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.stroke,
  },
  viewMapText: {
    ...TYPOGRAPHY.caption,
    fontWeight: '600',
    color: COLORS.neonPink,
  },

  /* Legend */
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.lg,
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
  legendPrice: {
    ...TYPOGRAPHY.label,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },

  /* Bottom Bar */
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingTop: SPACING.md,
    backgroundColor: COLORS.appBlack,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.stroke,
  },
  bottomContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SCREEN_PADDING,
    gap: SPACING.md,
  },
  bottomLeftCol: {
    // Takes the remaining space and shrinks (truncating its text) so a large
    // total or long label can never push the Continue button off-screen.
    flex: 1,
    minWidth: 0,
    gap: rs.ms(2),
  },
  bottomTotalAmount: {
    ...TYPOGRAPHY.cta,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  bottomPassCount: {
    ...TYPOGRAPHY.caption,
    fontWeight: '600',
    color: COLORS.mutedText,
  },
  bottomRightCol: {
    // Never shrink the CTA — it keeps its natural width regardless of the total.
    flexShrink: 0,
    alignItems: 'flex-end',
    gap: SPACING.xs,
  },
  bottomTotalLabel: {
    ...TYPOGRAPHY.label,
    color: COLORS.mutedText,
  },
  /* Security Footer */
  securityFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.xs,
    marginTop: SPACING.md,
  },
  securityText: {
    ...TYPOGRAPHY.label,
    color: COLORS.mutedText,
  },
});
