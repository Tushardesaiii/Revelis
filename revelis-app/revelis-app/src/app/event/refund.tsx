import React, { useState, useEffect } from 'react';
import { View, ScrollView, Pressable, Image, StyleSheet, Alert } from 'react-native';
import { Text } from '@/components/ui/AppText';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useRouter, useLocalSearchParams } from 'expo-router';
import * as haptics from '@/lib/haptics';
import { COLORS, GRADIENTS, TYPOGRAPHY, SPACING, RADIUS } from '@/constants/theme';
import { SCREEN_PADDING } from '@/constants/layout';
import {
  GlassCard,
  GradientText,
  GradientButton,
  SafeAreaWrapper,
  GlassBackButton,
} from '@/components/ui';
import {
  ReveliLogo,
  IconCheck,
  IconChevronDown,
  IconChevronRight,
} from '@/components/icons';
import { refundService, bookingService } from '@/services';
import type { Booking } from '@/types';
import * as rs from '@/lib/responsive';

type RefundDest = 'wallet' | 'original';

const TIMELINE_STEPS = [
  { label: 'Refund initiated', detail: 'Within 2 min', icon: '1' },
  { label: 'Amount credited', detail: 'Instant to wallet', icon: '2' },
  { label: 'Refund complete', detail: "You're all set!", icon: '3' },
];

export default function RefundScreen() {
  const router = useRouter();
  const { bookingId } = useLocalSearchParams<{ bookingId?: string }>();
  const [refundTo, setRefundTo] = useState<RefundDest>('wallet');
  const [isProcessing, setIsProcessing] = useState(false);
  const [booking, setBooking] = useState<Booking | null>(null);

  useEffect(() => {
    let active = true;
    if (!bookingId) return;
    bookingService
      .getBookingById(bookingId)
      .then((b) => active && setBooking(b))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [bookingId]);

  const t = booking?.tickets?.[0];
  const eventImage = t?.eventImage;
  const eventTitle = t?.eventTitle ?? 'Your booking';
  const venueName = t?.venueName ?? '';
  const city = t?.city ?? '';

  const dateLabel = t?.eventDate
    ? new Date(t.eventDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    : 'Oct 5 - 13, 2025';

  const ticketsCount = booking?.tickets?.length ?? 1;
  const passName = t?.passName ?? 'General';
  const metaLabel = `${ticketsCount} Person${ticketsCount > 1 ? 's' : ''}, ${passName}${t?.gate ? `, Gate ${t.gate}` : ''}`;
  const formattedAmount = booking?.totalAmount != null
    ? `₹${booking.totalAmount.toLocaleString('en-IN')}`
    : '₹...';

  const handleStartRefund = async () => {
    if (!bookingId) {
      Alert.alert('No booking selected', 'Open this from one of your bookings to request a refund.');
      return;
    }
    setIsProcessing(true);
    try {
      await refundService.requestRefund(bookingId, 'Change of plans', refundTo);
      haptics.success();
      Alert.alert(
        'Refund Initiated',
        refundTo === 'wallet'
          ? 'Your refund has been processed instantly to your Revelis Coins Wallet!'
          : 'Your refund request has been submitted. It will take 3-5 working days to reflect in your original payment method.',
        [{ text: 'OK', onPress: () => router.back() }]
      );
    } catch (e: any) {
      Alert.alert('Refund Failed', e?.message || 'Something went wrong. Please try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <SafeAreaWrapper>
      <View style={styles.header}>
        <GlassBackButton onPress={() => router.back()} />
        <View style={{ flex: 1 }} />
        <ReveliLogo size={rs.ms(28)} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <GradientText text="Refund Center" style={styles.pageTitle} />
        <Text style={styles.subtitle}>Hassle-free. Instant. Reliable.</Text>

        <View style={styles.eligibleBadge}>
          <IconCheck size={rs.ms(14)} color={COLORS.success} />
          <Text style={styles.eligibleText}>Eligible for refund</Text>
        </View>

        {/* Event Card */}
        <Animated.View entering={FadeInDown.delay(100).duration(400)}>
          <GlassCard hasBorder={false} borderRadius={RADIUS.card}>
            <View style={styles.eventCard}>
              {!!eventImage && (
                <Image
                  source={{ uri: eventImage }}
                  style={styles.eventImage}
                />
              )}
              <View style={styles.eventInfo}>
                <Text style={styles.eventTitle}>{eventTitle}</Text>
                {(!!venueName || !!city) && (
                  <Text style={styles.eventVenue}>
                    {[venueName, city].filter(Boolean).join(', ')}
                  </Text>
                )}
                <Text style={styles.eventDates}>
                  {dateLabel}
                </Text>
                <Text style={styles.eventMeta}>
                  {metaLabel}
                </Text>
              </View>
            </View>
          </GlassCard>
        </Animated.View>

        {/* Instant Refund Available */}
        <Animated.View entering={FadeInDown.delay(200).duration(400)}>
          <View style={styles.instantCard}>
            <View style={styles.instantIcon}>
              <IconCheck size={rs.ms(20)} color={COLORS.success} />
            </View>
            <View>
              <Text style={styles.instantTitle}>Instant refund available</Text>
              <Text style={styles.instantSub}>
                You are eligible for a full refund.
              </Text>
            </View>
          </View>
        </Animated.View>

        {/* Refund Amount */}
        <Animated.View entering={FadeInDown.delay(300).duration(400)}>
          <View style={styles.amountSection}>
            <Text style={styles.amountLabel}>Refund Amount</Text>
            <Text style={styles.amountValue}>{formattedAmount}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="View Breakdown" style={{minWidth: rs.ms(44),minHeight: rs.ms(44),justifyContent:'center',alignItems:'center'}}>
              <Text style={styles.breakdownLink}>View Breakup &gt;</Text>
            </Pressable>
          </View>
        </Animated.View>

        {/* Refund To Options */}
        <Text style={styles.sectionLabel}>Refund to</Text>

        <Animated.View entering={FadeInDown.delay(400).duration(400)}>
          <Pressable onPress={() => {
            haptics.tap();
            setRefundTo('wallet');
          }} accessibilityRole="radio" accessibilityLabel={`Revelis Wallet, instant refund, ${booking?.totalAmount ?? ''} rupees`} accessibilityState={{selected: refundTo === 'wallet'}}>
            <GlassCard
              hasBorder={refundTo === 'wallet'}
              borderColors={refundTo === 'wallet' ? [COLORS.success, COLORS.cyanGlow] : undefined}
              borderRadius={RADIUS.card}
            >
              <View style={styles.optionCard}>
                <View style={styles.optionRadio}>
                  <View style={[
                    styles.radioOuter,
                    refundTo === 'wallet' && styles.radioOuterActive,
                  ]}>
                    {refundTo === 'wallet' && <View style={styles.radioInner} />}
                  </View>
                </View>
                <View style={styles.optionContent}>
                  <View style={styles.optionTitleRow}>
                    <Text style={styles.optionTitle}>Revelis Wallet (Instant)</Text>
                    <View style={styles.instantBadge}>
                      <Text style={styles.instantBadgeText}>Instant</Text>
                    </View>
                  </View>
                  <Text style={styles.optionAmount}>{formattedAmount}</Text>
                  <Text style={styles.optionSub}>
                    Get refund to your wallet immediately
                  </Text>
                </View>
              </View>
            </GlassCard>
          </Pressable>
        </Animated.View>

        <View style={{ height: SPACING.md }} />

        <Animated.View entering={FadeInDown.delay(450).duration(400)}>
          <Pressable onPress={() => {
            haptics.tap();
            setRefundTo('original');
          }} accessibilityRole="radio" accessibilityLabel={`Original payment method, 3 to 5 days, ${booking?.totalAmount ?? ''} rupees`} accessibilityState={{selected: refundTo === 'original'}}>
            <GlassCard
              hasBorder={refundTo === 'original'}
              borderColors={refundTo === 'original' ? [COLORS.success, COLORS.cyanGlow] : undefined}
              borderRadius={RADIUS.card}
            >
              <View style={styles.optionCard}>
                <View style={styles.optionRadio}>
                  <View style={[
                    styles.radioOuter,
                    refundTo === 'original' && styles.radioOuterActive,
                  ]}>
                    {refundTo === 'original' && <View style={styles.radioInner} />}
                  </View>
                </View>
                <View style={styles.optionContent}>
                  <Text style={styles.optionTitle}>
                    Original Payment Method (3-5 days)
                  </Text>
                  <Text style={styles.optionAmount}>{formattedAmount}</Text>
                  <Text style={styles.optionSub}>
                    Refund to your bank / card / UPI
                  </Text>
                </View>
              </View>
            </GlassCard>
          </Pressable>
        </Animated.View>

        {/* Reason Dropdown */}
        <Text style={[styles.sectionLabel, { marginTop: SPACING.xl }]}>
          Reason for refund
        </Text>
        <Animated.View entering={FadeInDown.delay(500).duration(400)}>
          <Pressable accessibilityRole="button" accessibilityLabel="Select a reason for refund">
            <GlassCard hasBorder={false} borderRadius={RADIUS.card}>
              <View style={styles.dropdownCard}>
                <Text style={styles.dropdownPlaceholder}>Select a reason</Text>
                <IconChevronDown size={rs.ms(20)} color={COLORS.textSecondary} />
              </View>
            </GlassCard>
          </Pressable>
        </Animated.View>

        {/* Timeline */}
        <Animated.View entering={FadeInDown.delay(600).duration(400)}>
          <View style={styles.timelineSection}>
            {TIMELINE_STEPS.map((step, i) => (
              <View key={i} style={styles.timelineRow}>
                <View style={styles.timelineLeft}>
                  <View style={styles.timelineCircle}>
                    <Text style={styles.timelineNum}>{step.icon}</Text>
                  </View>
                  {i < TIMELINE_STEPS.length - 1 && (
                    <View style={styles.timelineLine} />
                  )}
                </View>
                <View style={styles.timelineContent}>
                  <Text style={styles.timelineLabel}>{step.label}</Text>
                  <Text style={styles.timelineDetail}>{step.detail}</Text>
                </View>
              </View>
            ))}
          </View>
        </Animated.View>

        {/* Transparent Rules */}
        <Animated.View entering={FadeInDown.delay(700).duration(400)}>
          <GlassCard hasBorder={false} borderRadius={RADIUS.card}>
            <View style={styles.rulesCard}>
              <Text style={styles.rulesTitle}>Transparent refund rules before booking</Text>
              <Text style={styles.rulesSub}>
                We believe in clarity: know when you're eligible, how much you'll get, and how long it takes.
              </Text>
              <Pressable accessibilityRole="button" accessibilityLabel="View refund policy" style={{minWidth: rs.ms(44),minHeight: rs.ms(44),justifyContent:'center'}}>
                <Text style={styles.viewPolicyLink}>View policy &gt;</Text>
              </Pressable>
            </View>
          </GlassCard>
        </Animated.View>

        {/* Request Refund Button */}
        <View style={{ marginTop: SPACING.xl, marginBottom: SPACING.xxxl }}>
          <GradientButton
            title={isProcessing ? 'Processing...' : 'Start Refund'}
            onPress={handleStartRefund}
            size="lg"
            fullWidth
            loading={isProcessing}
          />
        </View>
      </ScrollView>
    </SafeAreaWrapper>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SCREEN_PADDING,
    height: rs.ms(56),
  },
  scrollContent: {
    paddingHorizontal: SCREEN_PADDING,
    paddingBottom: rs.ms(40),
  },
  pageTitle: {
    fontSize: rs.fs(28),
    fontWeight: '700',
    lineHeight: rs.fs(36),
  },
  subtitle: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.mutedText,
    marginTop: SPACING.xs,
    marginBottom: SPACING.md,
  },
  eligibleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
    backgroundColor: `${COLORS.success}1A`,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.full,
    alignSelf: 'flex-start',
    marginBottom: SPACING.lg,
  },
  eligibleText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.success,
    fontWeight: '600',
  },
  eventCard: {
    flexDirection: 'row',
    padding: SPACING.lg,
  },
  eventImage: {
    width: rs.ms(72),
    height: rs.ms(72),
    borderRadius: RADIUS.card / 2,
    marginRight: SPACING.md,
  },
  eventInfo: {
    flex: 1,
  },
  eventTitle: {
    ...TYPOGRAPHY.body,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  eventVenue: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    marginTop: rs.ms(2),
  },
  eventDates: {
    ...TYPOGRAPHY.caption,
    color: COLORS.mutedText,
    marginTop: rs.ms(2),
  },
  eventMeta: {
    ...TYPOGRAPHY.caption,
    color: COLORS.mutedText,
    marginTop: rs.ms(4),
  },
  instantCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: `${COLORS.success}0D`,
    borderWidth: 1,
    borderColor: `${COLORS.success}33`,
    borderRadius: RADIUS.card,
    padding: SPACING.lg,
    marginTop: SPACING.lg,
    gap: SPACING.md,
  },
  instantIcon: {
    width: rs.ms(40),
    height: rs.ms(40),
    borderRadius: rs.ms(20),
    backgroundColor: `${COLORS.success}1A`,
    justifyContent: 'center',
    alignItems: 'center',
  },
  instantTitle: {
    ...TYPOGRAPHY.body,
    fontWeight: '600',
    color: COLORS.success,
  },
  instantSub: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    marginTop: rs.ms(2),
  },
  amountSection: {
    alignItems: 'center',
    marginTop: SPACING.xl,
    marginBottom: SPACING.lg,
  },
  amountLabel: {
    ...TYPOGRAPHY.caption,
    color: COLORS.mutedText,
  },
  amountValue: {
    fontSize: rs.fs(40),
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginTop: SPACING.xs,
  },
  breakdownLink: {
    ...TYPOGRAPHY.caption,
    color: COLORS.neonPink,
    fontWeight: '600',
    marginTop: SPACING.sm,
  },
  sectionLabel: {
    ...TYPOGRAPHY.body,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: SPACING.md,
    marginTop: SPACING.md,
  },
  optionCard: {
    flexDirection: 'row',
    padding: SPACING.lg,
  },
  optionRadio: {
    marginRight: SPACING.md,
    paddingTop: rs.ms(2),
  },
  radioOuter: {
    width: rs.ms(22),
    height: rs.ms(22),
    borderRadius: rs.ms(11),
    borderWidth: 2,
    borderColor: COLORS.stroke,
    justifyContent: 'center',
    alignItems: 'center',
  },
  radioOuterActive: {
    borderColor: COLORS.success,
  },
  radioInner: {
    width: rs.ms(12),
    height: rs.ms(12),
    borderRadius: rs.ms(6),
    backgroundColor: COLORS.success,
  },
  optionContent: {
    flex: 1,
  },
  optionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  optionTitle: {
    ...TYPOGRAPHY.bodySmall,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  instantBadge: {
    backgroundColor: `${COLORS.success}1A`,
    paddingHorizontal: SPACING.sm,
    paddingVertical: rs.ms(1),
    borderRadius: RADIUS.full,
  },
  instantBadgeText: {
    ...TYPOGRAPHY.label,
    color: COLORS.success,
    fontWeight: '700',
  },
  optionAmount: {
    ...TYPOGRAPHY.title,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginTop: SPACING.xs,
  },
  optionSub: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    marginTop: rs.ms(2),
  },
  dropdownCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: SPACING.lg,
  },
  dropdownPlaceholder: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.mutedText,
  },
  timelineSection: {
    marginTop: SPACING.xl,
  },
  timelineRow: {
    flexDirection: 'row',
  },
  timelineLeft: {
    alignItems: 'center',
    width: rs.ms(36),
    marginRight: SPACING.md,
  },
  timelineCircle: {
    width: rs.ms(28),
    height: rs.ms(28),
    borderRadius: rs.ms(14),
    backgroundColor: `${COLORS.success}1A`,
    justifyContent: 'center',
    alignItems: 'center',
  },
  timelineNum: {
    ...TYPOGRAPHY.caption,
    fontWeight: '700',
    color: COLORS.success,
  },
  timelineLine: {
    width: rs.ms(2),
    flex: 1,
    backgroundColor: COLORS.stroke,
    marginVertical: SPACING.xs,
  },
  timelineContent: {
    flex: 1,
    paddingBottom: SPACING.xl,
  },
  timelineLabel: {
    ...TYPOGRAPHY.bodySmall,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  timelineDetail: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    marginTop: rs.ms(2),
  },
  rulesCard: {
    padding: SPACING.lg,
  },
  rulesTitle: {
    ...TYPOGRAPHY.body,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  rulesSub: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    marginTop: SPACING.xs,
    lineHeight: rs.fs(20),
  },
  viewPolicyLink: {
    ...TYPOGRAPHY.caption,
    color: COLORS.neonPink,
    fontWeight: '600',
    marginTop: SPACING.md,
  },
});
