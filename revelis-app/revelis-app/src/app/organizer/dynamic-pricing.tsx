import React, { useState } from 'react';
import { View, ScrollView, Switch, StyleSheet } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import SafeAreaWrapper from '@/components/ui/SafeAreaWrapper';
import ScreenHeader from '@/components/ui/ScreenHeader';
import GlassCard from '@/components/ui/GlassCard';
import GradientButton from '@/components/ui/GradientButton';
import SectionHeader from '@/components/ui/SectionHeader';
import {
  COLORS,
  TYPOGRAPHY,
  SPACING,
  RADIUS,
} from '@/constants/theme';
import { SCREEN_PADDING } from '@/constants/layout';
import * as rs from '@/lib/responsive';

interface PriceRow {
  passType: string;
  current: number;
  suggested: number;
  change: string;
  changePercent: number;
  reason: string;
}

const PRICING_DATA: PriceRow[] = [
  { passType: 'General', current: 799, suggested: 899, change: '+12%', changePercent: 12, reason: 'High demand' },
  { passType: 'Couple', current: 1499, suggested: 1699, change: '+13%', changePercent: 13, reason: 'Selling fast' },
  { passType: 'VIP', current: 2499, suggested: 2499, change: '0%', changePercent: 0, reason: 'Optimal' },
  { passType: 'Family', current: 999, suggested: 899, change: '-10%', changePercent: -10, reason: 'Low uptake' },
];

const PRICE_HISTORY = [
  { day: 'D1', value: 0.5 },
  { day: 'D2', value: 0.55 },
  { day: 'D3', value: 0.6 },
  { day: 'D4', value: 0.58 },
  { day: 'D5', value: 0.7 },
  { day: 'D6', value: 0.85 },
  { day: 'D7', value: 0.9 },
];

export default function DynamicPricing() {
  const router = useRouter();
  const [autoPricing, setAutoPricing] = useState(false);

  const getChangeColor = (percent: number) => {
    if (percent > 0) return COLORS.success;
    if (percent < 0) return COLORS.danger;
    return COLORS.textSecondary;
  };

  return (
    <SafeAreaWrapper>
      <ScreenHeader
        title="Dynamic Pricing"
        showBack
        onBack={() => router.back()}
      />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.subtitle}>AI-optimized pricing suggestions</Text>

        <GlassCard style={styles.selectorCard} hasBorder={false}>
          <Text style={styles.selectorLabel}>Event</Text>
          <Text style={styles.selectorValue}>Neon Garba Nights 2025</Text>
        </GlassCard>

        <SectionHeader title="Current vs Suggested" showSeeAll={false} />
        {PRICING_DATA.map((row, idx) => (
          <GlassCard key={idx} style={styles.priceCard} hasBorder={false}>
            <View style={styles.priceHeader}>
              <Text style={styles.passType}>{row.passType}</Text>
              <Text style={[styles.changeText, { color: getChangeColor(row.changePercent) }]}>
                {row.change}
              </Text>
            </View>
            <View style={styles.priceRow}>
              <View style={styles.priceCol}>
                <Text style={styles.priceLabel}>Current</Text>
                <Text style={styles.priceValue}>₹{row.current.toLocaleString()}</Text>
              </View>
              <View style={styles.priceArrow}>
                <Text style={styles.arrowText}>→</Text>
              </View>
              <View style={styles.priceCol}>
                <Text style={styles.priceLabel}>Suggested</Text>
                <Text style={[styles.priceValue, styles.suggestedValue]}>₹{row.suggested.toLocaleString()}</Text>
              </View>
            </View>
            <Text style={styles.priceReason}>{row.reason}</Text>
          </GlassCard>
        ))}

        <GlassCard style={styles.impactCard} hasBorder>
          <Text style={styles.impactTitle}>Revenue Impact</Text>
          <Text style={styles.impactValue}>Estimated additional revenue: ₹4.2L</Text>
          <View style={styles.confidenceRow}>
            <View style={styles.confidenceBadge}>
              <Text style={styles.confidenceText}>Confidence: 87%</Text>
            </View>
          </View>
        </GlassCard>

        <SectionHeader title="Price History" subtitle="Last 7 days" showSeeAll={false} />
        <GlassCard style={styles.chartCard} hasBorder={false}>
          <View style={styles.chartContainer}>
            {PRICE_HISTORY.map((bar, idx) => (
              <View key={idx} style={styles.barCol}>
                <View style={styles.barWrapper}>
                  <LinearGradient
                    colors={[COLORS.electricBlue, COLORS.cyanGlow]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 0, y: 1 }}
                    style={[styles.bar, { height: `${bar.value * 100}%` as any }]}
                  />
                </View>
                <Text style={styles.barLabel}>{bar.day}</Text>
              </View>
            ))}
          </View>
        </GlassCard>

        <GlassCard style={styles.toggleCard} hasBorder={false}>
          <View style={styles.toggleRow}>
            <View style={styles.toggleInfo}>
              <Text style={styles.toggleTitle}>Enable auto-pricing</Text>
              <Text style={styles.toggleDesc}>Automatically adjust prices based on real-time demand</Text>
            </View>
            <Switch
              value={autoPricing}
              onValueChange={setAutoPricing}
              trackColor={{ false: COLORS.stroke, true: COLORS.neonPink + '60' }}
              thumbColor={autoPricing ? COLORS.neonPink : COLORS.textSecondary}
              accessibilityRole="switch"
              accessibilityLabel="Enable auto-pricing"
              accessibilityState={{checked: autoPricing}}
            />
          </View>
        </GlassCard>

        <View style={styles.ctaWrap}>
          <GradientButton
            title="Apply Suggested Prices"
            onPress={() => {}}
            fullWidth
            size="lg"
          />
        </View>

        <View style={styles.warningRow}>
          <Text style={styles.warningText}>Prices update every 6 hours based on demand</Text>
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
  selectorCard: {
    padding: SPACING.lg,
    marginBottom: SPACING.xxl,
  },
  selectorLabel: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    marginBottom: SPACING.xs,
  },
  selectorValue: {
    ...TYPOGRAPHY.body,
    color: COLORS.textPrimary,
    fontWeight: '600',
  },
  priceCard: {
    padding: SPACING.lg,
    marginBottom: SPACING.md,
  },
  priceHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  passType: {
    ...TYPOGRAPHY.body,
    color: COLORS.textPrimary,
    fontWeight: '600',
  },
  changeText: {
    ...TYPOGRAPHY.bodySmall,
    fontWeight: '700',
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  priceCol: { flex: 1 },
  priceLabel: {
    ...TYPOGRAPHY.label,
    color: COLORS.textSecondary,
    marginBottom: rs.ms(2),
  },
  priceValue: {
    ...TYPOGRAPHY.title,
    color: COLORS.textPrimary,
    fontWeight: '700',
  },
  suggestedValue: {
    color: COLORS.neonPink,
  },
  priceArrow: {
    paddingHorizontal: SPACING.md,
  },
  arrowText: {
    fontSize: rs.fs(20),
    color: COLORS.mutedText,
  },
  priceReason: {
    ...TYPOGRAPHY.caption,
    color: COLORS.mutedText,
  },
  impactCard: {
    padding: SPACING.xl,
    marginBottom: SPACING.xxl,
  },
  impactTitle: {
    ...TYPOGRAPHY.body,
    color: COLORS.textPrimary,
    fontWeight: '600',
    marginBottom: SPACING.sm,
  },
  impactValue: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.success,
    fontWeight: '500',
  },
  confidenceRow: { marginTop: SPACING.md },
  confidenceBadge: {
    backgroundColor: COLORS.electricBlue + '1A',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.chip,
    alignSelf: 'flex-start',
  },
  confidenceText: {
    ...TYPOGRAPHY.label,
    color: COLORS.electricBlue,
    fontWeight: '600',
  },
  chartCard: {
    padding: SPACING.lg,
    marginBottom: SPACING.xxl,
  },
  chartContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    height: rs.ms(100),
  },
  barCol: { flex: 1, alignItems: 'center' },
  barWrapper: {
    flex: 1,
    width: rs.ms(18),
    justifyContent: 'flex-end',
    marginBottom: SPACING.sm,
  },
  bar: {
    width: '100%',
    borderRadius: rs.ms(4),
    minHeight: rs.ms(6),
  },
  barLabel: {
    ...TYPOGRAPHY.label,
    color: COLORS.textSecondary,
  },
  toggleCard: {
    padding: SPACING.lg,
    marginBottom: SPACING.xl,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  toggleInfo: { flex: 1, marginRight: SPACING.md },
  toggleTitle: {
    ...TYPOGRAPHY.body,
    color: COLORS.textPrimary,
    fontWeight: '600',
  },
  toggleDesc: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    marginTop: rs.ms(2),
  },
  ctaWrap: { marginBottom: SPACING.lg },
  warningRow: {
    alignItems: 'center',
    marginBottom: SPACING.xl,
  },
  warningText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.warning,
  },
  bottomSpacer: { height: rs.ms(40) },
});
