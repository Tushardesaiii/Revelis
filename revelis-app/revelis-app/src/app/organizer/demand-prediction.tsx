import React from 'react';
import { View, ScrollView, Pressable, StyleSheet } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import SafeAreaWrapper from '@/components/ui/SafeAreaWrapper';
import ScreenHeader from '@/components/ui/ScreenHeader';
import GlassCard from '@/components/ui/GlassCard';
import SectionHeader from '@/components/ui/SectionHeader';
import { IconChevronRight, IconDemand } from '@/components/icons';
import {
  COLORS,
  GRADIENTS,
  TYPOGRAPHY,
  SPACING,
  RADIUS,
} from '@/constants/theme';
import { SCREEN_PADDING } from '@/constants/layout';
import * as rs from '@/lib/responsive';

const DEMAND_CURVE = [
  { night: 'N1', value: 0.95, level: 'high' },
  { night: 'N2', value: 0.65, level: 'medium' },
  { night: 'N3', value: 0.55, level: 'medium' },
  { night: 'N4', value: 0.50, level: 'medium' },
  { night: 'N5', value: 0.60, level: 'medium' },
  { night: 'N6', value: 0.70, level: 'medium' },
  { night: 'N7', value: 0.80, level: 'high' },
  { night: 'N8', value: 0.90, level: 'high' },
  { night: 'N9', value: 0.40, level: 'low' },
];

const LEVEL_COLORS: Record<string, string> = {
  high: COLORS.success,
  medium: COLORS.warning,
  low: COLORS.danger,
};

const KEY_FACTORS = [
  { text: 'Navratri timing: +45% demand', impact: '+45%', positive: true },
  { text: 'Weekend nights: +30% demand', impact: '+30%', positive: true },
  { text: 'Artist lineup: +25% demand', impact: '+25%', positive: true },
  { text: 'Weather forecast: Clear, +10%', impact: '+10%', positive: true },
  { text: 'Competitor events: -15% demand', impact: '-15%', positive: false },
];

export default function DemandPrediction() {
  const router = useRouter();

  return (
    <SafeAreaWrapper>
      <ScreenHeader
        title="Demand Prediction"
        showBack
        onBack={() => router.back()}
      />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.titleSection}>
          <Text style={styles.subtitle}>AI-powered demand forecast</Text>
          <Text style={styles.sparkle}>*</Text>
        </View>

        <GlassCard style={styles.selectorCard} hasBorder={false}>
          <Text style={styles.selectorLabel}>Event</Text>
          <Text style={styles.selectorValue}>Neon Garba Nights 2025</Text>
        </GlassCard>

        <GlassCard style={styles.heroCard} hasBorder>
          <View style={styles.heroIconBg}>
            <IconDemand size={rs.ms(28)} color={COLORS.neonPink} />
          </View>
          <Text style={styles.heroValue}>8,500 tickets</Text>
          <Text style={styles.heroLabel}>Predicted Demand</Text>
          <View style={styles.heroBadgeRow}>
            <View style={styles.confidenceBadge}>
              <Text style={styles.confidenceText}>High Confidence</Text>
            </View>
          </View>
          <Text style={styles.heroDetail}>Based on 15 data signals</Text>
        </GlassCard>

        <SectionHeader title="Demand Curve" subtitle="9 Nights" showSeeAll={false} />
        <GlassCard style={styles.chartCard} hasBorder={false}>
          <View style={styles.chartContainer}>
            {DEMAND_CURVE.map((bar, idx) => (
              <View key={idx} style={styles.barCol}>
                <View style={styles.barWrapper}>
                  <View
                    style={[
                      styles.bar,
                      {
                        height: `${bar.value * 100}%` as any,
                        backgroundColor: LEVEL_COLORS[bar.level],
                      },
                    ]}
                  />
                </View>
                <Text style={styles.barLabel}>{bar.night}</Text>
              </View>
            ))}
          </View>
          <View style={styles.legendRow}>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: COLORS.success }]} />
              <Text style={styles.legendText}>High</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: COLORS.warning }]} />
              <Text style={styles.legendText}>Medium</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: COLORS.danger }]} />
              <Text style={styles.legendText}>Low</Text>
            </View>
          </View>
        </GlassCard>

        <SectionHeader title="Key Factors" showSeeAll={false} />
        {KEY_FACTORS.map((factor, idx) => (
          <GlassCard key={idx} style={styles.factorCard} hasBorder={false}>
            <View style={styles.factorRow}>
              <Text style={styles.factorText}>{factor.text}</Text>
              <Text style={[styles.factorImpact, { color: factor.positive ? COLORS.success : COLORS.danger }]}>
                {factor.impact}
              </Text>
            </View>
          </GlassCard>
        ))}

        <SectionHeader title="AI Recommendations" showSeeAll={false} />
        <GlassCard style={styles.recCard} hasBorder>
          <Text style={styles.recText}>
            Consider adding VIP passes for Night 1 and 8. Expected sellout by Oct 3.
          </Text>
        </GlassCard>

        <Pressable
          style={styles.linkRow}
          onPress={() => router.push('/organizer/dynamic-pricing')}
          accessibilityRole="button"
          accessibilityLabel="Price Optimization"
        >
          <Text style={styles.linkText}>Price Optimization</Text>
          <IconChevronRight size={rs.ms(18)} color={COLORS.neonPink} />
        </Pressable>

        <View style={styles.bottomSpacer} />
      </ScrollView>
    </SafeAreaWrapper>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: SCREEN_PADDING },
  titleSection: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.xl,
  },
  subtitle: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
    flex: 1,
  },
  sparkle: { fontSize: rs.fs(24), color: COLORS.neonPink },
  selectorCard: {
    padding: SPACING.lg,
    marginBottom: SPACING.lg,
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
  heroCard: {
    padding: SPACING.xl,
    alignItems: 'center',
    marginBottom: SPACING.xxl,
  },
  heroIconBg: {
    width: rs.ms(56),
    height: rs.ms(56),
    borderRadius: rs.ms(28),
    backgroundColor: 'rgba(255, 62, 158, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  heroValue: {
    ...TYPOGRAPHY.sectionTitle,
    color: COLORS.textPrimary,
    fontWeight: '700',
  },
  heroLabel: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
    marginTop: SPACING.xs,
  },
  heroBadgeRow: {
    flexDirection: 'row',
    marginTop: SPACING.md,
  },
  confidenceBadge: {
    backgroundColor: COLORS.success + '1A',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.chip,
  },
  confidenceText: {
    ...TYPOGRAPHY.label,
    color: COLORS.success,
    fontWeight: '600',
  },
  heroDetail: {
    ...TYPOGRAPHY.caption,
    color: COLORS.mutedText,
    marginTop: SPACING.sm,
  },
  chartCard: {
    padding: SPACING.lg,
    marginBottom: SPACING.xxl,
  },
  chartContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    height: rs.ms(140),
    marginBottom: SPACING.md,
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
  legendRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: SPACING.xl,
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
  legendText: {
    ...TYPOGRAPHY.label,
    color: COLORS.textSecondary,
  },
  factorCard: {
    padding: SPACING.lg,
    marginBottom: SPACING.sm,
  },
  factorRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  factorText: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textPrimary,
    flex: 1,
    marginRight: SPACING.md,
  },
  factorImpact: {
    ...TYPOGRAPHY.body,
    fontWeight: '700',
  },
  recCard: {
    padding: SPACING.xl,
    marginBottom: SPACING.xl,
  },
  recText: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
    lineHeight: rs.fs(22),
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.glassCard,
    borderRadius: RADIUS.card,
    padding: SPACING.lg,
    marginBottom: SPACING.xl,
  },
  linkText: {
    ...TYPOGRAPHY.body,
    color: COLORS.neonPink,
    fontWeight: '600',
  },
  bottomSpacer: { height: rs.ms(40) },
});
