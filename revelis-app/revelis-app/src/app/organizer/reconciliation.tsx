import React from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { useRouter } from 'expo-router';
import SafeAreaWrapper from '@/components/ui/SafeAreaWrapper';
import ScreenHeader from '@/components/ui/ScreenHeader';
import GlassCard from '@/components/ui/GlassCard';
import GradientButton from '@/components/ui/GradientButton';
import SectionHeader from '@/components/ui/SectionHeader';
import { IconDownload } from '@/components/icons';
import {
  COLORS,
  TYPOGRAPHY,
  SPACING,
  RADIUS,
} from '@/constants/theme';
import { SCREEN_PADDING } from '@/constants/layout';
import * as rs from '@/lib/responsive';

const SUMMARY = [
  { label: 'Total Collected', value: '₹28.5L', color: COLORS.electricBlue },
  { label: 'Settled', value: '₹24.5L', color: COLORS.success },
  { label: 'Pending', value: '₹4.0L', color: COLORS.warning },
];

const RECONCILIATION_LIST = [
  {
    id: '1',
    name: 'Neon Garba Nights',
    collected: '₹15.2L',
    settled: '₹12.4L',
    pending: '₹2.8L',
    status: 'In Progress',
    statusColor: COLORS.warning,
  },
  {
    id: '2',
    name: 'Moonlight Garba Fest',
    collected: '₹9.8L',
    settled: '₹8.1L',
    pending: '₹1.7L',
    status: 'In Progress',
    statusColor: COLORS.warning,
  },
  {
    id: '3',
    name: 'Shreeji Garba Utsav',
    collected: '₹3.5L',
    settled: '₹4.0L',
    pending: '₹0',
    status: 'Completed',
    statusColor: COLORS.success,
  },
];

const TRANSACTION_LOG = [
  { id: '1', date: 'Oct 5', type: 'Settlement', amount: '₹3.2L', status: 'Completed', statusColor: COLORS.success },
  { id: '2', date: 'Oct 4', type: 'Collection', amount: '₹1.8L', status: 'Completed', statusColor: COLORS.success },
  { id: '3', date: 'Oct 3', type: 'Settlement', amount: '₹2.5L', status: 'Processing', statusColor: COLORS.warning },
  { id: '4', date: 'Oct 2', type: 'Refund', amount: '-₹0.3L', status: 'Completed', statusColor: COLORS.success },
  { id: '5', date: 'Oct 1', type: 'Collection', amount: '₹4.1L', status: 'Completed', statusColor: COLORS.success },
];

const DEDUCTIONS = [
  { label: 'Platform fee', value: '5%' },
  { label: 'Payment gateway', value: '2%' },
  { label: 'GST', value: '18%' },
];

export default function Reconciliation() {
  const router = useRouter();

  return (
    <SafeAreaWrapper>
      <ScreenHeader
        title="Reconciliation"
        showBack
        onBack={() => router.back()}
      />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.subtitle}>Payment tracking and settlement</Text>

        <View style={styles.summaryRow}>
          {SUMMARY.map((item, idx) => (
            <GlassCard key={idx} style={styles.summaryCard} hasBorder={false}>
              <Text style={[styles.summaryValue, { color: item.color }]}>{item.value}</Text>
              <Text style={styles.summaryLabel}>{item.label}</Text>
            </GlassCard>
          ))}
        </View>

        <SectionHeader title="Reconciliation Status" showSeeAll={false} />
        {RECONCILIATION_LIST.map((item) => (
          <GlassCard key={item.id} style={styles.reconCard} hasBorder={false}>
            <View style={styles.reconHeader}>
              <Text style={styles.reconName}>{item.name}</Text>
              <View style={[styles.statusBadge, { backgroundColor: item.statusColor + '1A' }]}>
                <Text style={[styles.statusText, { color: item.statusColor }]}>{item.status}</Text>
              </View>
            </View>
            <View style={styles.reconStats}>
              <View style={styles.reconStat}>
                <Text style={styles.reconStatLabel}>Collected</Text>
                <Text style={styles.reconStatValue}>{item.collected}</Text>
              </View>
              <View style={styles.reconStat}>
                <Text style={styles.reconStatLabel}>Settled</Text>
                <Text style={styles.reconStatValue}>{item.settled}</Text>
              </View>
              <View style={styles.reconStat}>
                <Text style={styles.reconStatLabel}>Pending</Text>
                <Text style={styles.reconStatValue}>{item.pending}</Text>
              </View>
            </View>
          </GlassCard>
        ))}

        <SectionHeader title="Transaction Log" subtitle="Last 5 transactions" showSeeAll={false} />
        <GlassCard style={styles.logCard} hasBorder={false}>
          {TRANSACTION_LOG.map((tx, idx) => (
            <View key={tx.id} style={[styles.logRow, idx < TRANSACTION_LOG.length - 1 && styles.logRowBorder]}>
              <View style={styles.logLeft}>
                <Text style={styles.logDate}>{tx.date}</Text>
                <Text style={styles.logType}>{tx.type}</Text>
              </View>
              <View style={styles.logRight}>
                <Text style={[styles.logAmount, tx.amount.startsWith('-') && { color: COLORS.danger }]}>
                  {tx.amount}
                </Text>
                <Text style={[styles.logStatus, { color: tx.statusColor }]}>{tx.status}</Text>
              </View>
            </View>
          ))}
        </GlassCard>

        <SectionHeader title="Deductions" showSeeAll={false} />
        <GlassCard style={styles.deductionsCard} hasBorder={false}>
          {DEDUCTIONS.map((d, idx) => (
            <View key={idx} style={[styles.deductionRow, idx < DEDUCTIONS.length - 1 && styles.deductionBorder]}>
              <Text style={styles.deductionLabel}>{d.label}</Text>
              <Text style={styles.deductionValue}>{d.value}</Text>
            </View>
          ))}
        </GlassCard>

        <View style={styles.ctaWrap}>
          <GradientButton
            title="Download Report"
            onPress={() => {}}
            fullWidth
            size="md"
            variant="outline"
            icon={<IconDownload size={rs.ms(18)} color={COLORS.textPrimary} />}
          />
        </View>

        <GlassCard style={styles.infoCard} hasBorder={false}>
          <Text style={styles.infoText}>
            Settlements are processed within 3-5 business days
          </Text>
        </GlassCard>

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
  summaryRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginBottom: SPACING.xxl,
  },
  summaryCard: {
    flex: 1,
    padding: SPACING.md,
    alignItems: 'center',
  },
  summaryValue: {
    ...TYPOGRAPHY.title,
    fontWeight: '700',
  },
  summaryLabel: {
    ...TYPOGRAPHY.label,
    color: COLORS.textSecondary,
    marginTop: rs.ms(2),
    textAlign: 'center',
  },
  reconCard: {
    padding: SPACING.lg,
    marginBottom: SPACING.md,
  },
  reconHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  reconName: {
    ...TYPOGRAPHY.body,
    color: COLORS.textPrimary,
    fontWeight: '600',
    flex: 1,
  },
  statusBadge: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.chip,
  },
  statusText: {
    ...TYPOGRAPHY.label,
    fontWeight: '600',
  },
  reconStats: {
    flexDirection: 'row',
  },
  reconStat: { flex: 1 },
  reconStatLabel: {
    ...TYPOGRAPHY.label,
    color: COLORS.textSecondary,
    marginBottom: rs.ms(2),
  },
  reconStatValue: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textPrimary,
    fontWeight: '600',
  },
  logCard: {
    padding: SPACING.lg,
    marginBottom: SPACING.xxl,
  },
  logRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: SPACING.md,
  },
  logRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.stroke,
  },
  logLeft: {},
  logDate: {
    ...TYPOGRAPHY.caption,
    color: COLORS.mutedText,
  },
  logType: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textPrimary,
    marginTop: rs.ms(2),
  },
  logRight: { alignItems: 'flex-end' },
  logAmount: {
    ...TYPOGRAPHY.body,
    color: COLORS.textPrimary,
    fontWeight: '700',
  },
  logStatus: {
    ...TYPOGRAPHY.label,
    marginTop: rs.ms(2),
  },
  deductionsCard: {
    padding: SPACING.lg,
    marginBottom: SPACING.xxl,
  },
  deductionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: SPACING.md,
  },
  deductionBorder: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.stroke,
  },
  deductionLabel: {
    ...TYPOGRAPHY.body,
    color: COLORS.textSecondary,
  },
  deductionValue: {
    ...TYPOGRAPHY.body,
    color: COLORS.textPrimary,
    fontWeight: '600',
  },
  ctaWrap: { marginBottom: SPACING.xl },
  infoCard: {
    padding: SPACING.lg,
    borderLeftWidth: 3,
    borderLeftColor: COLORS.electricBlue,
    marginBottom: SPACING.xl,
  },
  infoText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
  },
  bottomSpacer: { height: rs.ms(40) },
});
