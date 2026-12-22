import React from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { useRouter } from 'expo-router';
import SafeAreaWrapper from '@/components/ui/SafeAreaWrapper';
import ScreenHeader from '@/components/ui/ScreenHeader';
import GlassCard from '@/components/ui/GlassCard';
import GradientButton from '@/components/ui/GradientButton';
import SectionHeader from '@/components/ui/SectionHeader';
import { IconPayout } from '@/components/icons';
import {
  COLORS,
  TYPOGRAPHY,
  SPACING,
  RADIUS,
} from '@/constants/theme';
import { SCREEN_PADDING } from '@/constants/layout';
import * as rs from '@/lib/responsive';

const PAYOUT_HISTORY = [
  { id: '1', date: 'Oct 1, 2025', amount: '₹8.5L', status: 'Completed' },
  { id: '2', date: 'Sep 15, 2025', amount: '₹6.2L', status: 'Completed' },
  { id: '3', date: 'Sep 1, 2025', amount: '₹4.8L', status: 'Completed' },
];

const EARNINGS_BY_EVENT = [
  { name: 'Neon Garba Nights', amount: '₹12.4L', tickets: 507, percent: 0.51 },
  { name: 'Moonlight Garba Fest', amount: '₹8.1L', tickets: 340, percent: 0.33 },
  { name: 'Shreeji Garba Utsav', amount: '₹4.0L', tickets: 200, percent: 0.16 },
];

export default function Payout() {
  const router = useRouter();

  return (
    <SafeAreaWrapper>
      <ScreenHeader
        title="Payouts"
        showBack
        onBack={() => router.back()}
      />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.subtitle}>Track your earnings</Text>

        <GlassCard style={styles.heroCard} hasBorder>
          <View style={styles.heroIconBg}>
            <IconPayout size={rs.ms(28)} color={COLORS.success} />
          </View>
          <Text style={styles.heroLabel}>Total Earnings</Text>
          <Text style={styles.heroValue}>₹24.5L</Text>
          <Text style={styles.heroSub}>Available for payout: ₹18.2L</Text>
        </GlassCard>

        <GlassCard style={styles.nextPayoutCard} hasBorder={false}>
          <Text style={styles.nextPayoutTitle}>Next Payout</Text>
          <Text style={styles.nextPayoutAmount}>₹18.2L on Oct 15, 2025</Text>
          <Text style={styles.nextPayoutBank}>To HDFC Bank ****1234</Text>
        </GlassCard>

        <SectionHeader title="Payout History" showSeeAll={false} />
        {PAYOUT_HISTORY.map((item) => (
          <GlassCard key={item.id} style={styles.historyCard} hasBorder={false}>
            <View style={styles.historyRow}>
              <View>
                <Text style={styles.historyDate}>{item.date}</Text>
                <Text style={styles.historyAmount}>{item.amount}</Text>
              </View>
              <View style={styles.completedBadge}>
                <Text style={styles.completedText}>{item.status}</Text>
              </View>
            </View>
          </GlassCard>
        ))}

        <GlassCard style={styles.scheduleCard} hasBorder={false}>
          <Text style={styles.scheduleTitle}>Payout Schedule</Text>
          <Text style={styles.scheduleText}>Payouts are processed every 15 days</Text>
        </GlassCard>

        <SectionHeader title="Earnings Breakdown" subtitle="By event" showSeeAll={false} />
        {EARNINGS_BY_EVENT.map((event, idx) => (
          <GlassCard key={idx} style={styles.earningCard} hasBorder={false}>
            <View style={styles.earningHeader}>
              <Text style={styles.earningName}>{event.name}</Text>
              <Text style={styles.earningAmount}>{event.amount}</Text>
            </View>
            <Text style={styles.earningTickets}>{event.tickets} tickets</Text>
            <View style={styles.earningBarBg}>
              <View
                style={[
                  styles.earningBarFill,
                  {
                    width: `${event.percent * 100}%` as any,
                    backgroundColor: COLORS.neonPink,
                  },
                ]}
              />
            </View>
          </GlassCard>
        ))}

        <View style={styles.ctaWrap}>
          <GradientButton
            title="Request Early Payout"
            onPress={() => {}}
            fullWidth
            size="lg"
          />
        </View>

        <View style={styles.bottomSpacer} />
      </ScrollView>
    </SafeAreaWrapper>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: SCREEN_PADDING },
  subtitle: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
    marginBottom: SPACING.xl,
  },
  heroCard: {
    padding: SPACING.xl,
    alignItems: 'center',
    marginBottom: SPACING.lg,
  },
  heroIconBg: {
    width: rs.ms(56),
    height: rs.ms(56),
    borderRadius: rs.ms(28),
    backgroundColor: COLORS.success + '1A',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  heroLabel: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
  },
  heroValue: {
    ...TYPOGRAPHY.sectionTitle,
    color: COLORS.textPrimary,
    fontWeight: '700',
    marginTop: SPACING.xs,
  },
  heroSub: {
    ...TYPOGRAPHY.caption,
    color: COLORS.success,
    marginTop: SPACING.sm,
  },
  nextPayoutCard: {
    padding: SPACING.xl,
    marginBottom: SPACING.xxl,
  },
  nextPayoutTitle: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    fontWeight: '500',
    marginBottom: SPACING.sm,
  },
  nextPayoutAmount: {
    ...TYPOGRAPHY.title,
    color: COLORS.textPrimary,
    fontWeight: '700',
  },
  nextPayoutBank: {
    ...TYPOGRAPHY.caption,
    color: COLORS.mutedText,
    marginTop: SPACING.xs,
  },
  historyCard: {
    padding: SPACING.lg,
    marginBottom: SPACING.sm,
  },
  historyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  historyDate: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
  },
  historyAmount: {
    ...TYPOGRAPHY.body,
    color: COLORS.textPrimary,
    fontWeight: '700',
    marginTop: rs.ms(2),
  },
  completedBadge: {
    backgroundColor: COLORS.success + '1A',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.chip,
  },
  completedText: {
    ...TYPOGRAPHY.label,
    color: COLORS.success,
    fontWeight: '600',
  },
  scheduleCard: {
    padding: SPACING.lg,
    marginVertical: SPACING.xxl,
    borderLeftWidth: 3,
    borderLeftColor: COLORS.electricBlue,
  },
  scheduleTitle: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textPrimary,
    fontWeight: '600',
    marginBottom: SPACING.xs,
  },
  scheduleText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
  },
  earningCard: {
    padding: SPACING.lg,
    marginBottom: SPACING.sm,
  },
  earningHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: rs.ms(2),
  },
  earningName: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textPrimary,
    fontWeight: '500',
    flex: 1,
  },
  earningAmount: {
    ...TYPOGRAPHY.body,
    color: COLORS.textPrimary,
    fontWeight: '700',
  },
  earningTickets: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    marginBottom: SPACING.sm,
  },
  earningBarBg: {
    height: rs.ms(4),
    backgroundColor: COLORS.stroke,
    borderRadius: rs.ms(2),
    overflow: 'hidden',
  },
  earningBarFill: {
    height: '100%',
    borderRadius: rs.ms(2),
  },
  ctaWrap: { marginTop: SPACING.xl, marginBottom: SPACING.xl },
  bottomSpacer: { height: rs.ms(40) },
});
