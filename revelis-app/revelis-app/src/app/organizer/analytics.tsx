import React from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import SafeAreaWrapper from '@/components/ui/SafeAreaWrapper';
import ScreenHeader from '@/components/ui/ScreenHeader';
import GlassCard from '@/components/ui/GlassCard';
import SectionHeader from '@/components/ui/SectionHeader';
import {
  COLORS,
  GRADIENTS,
  TYPOGRAPHY,
  SPACING,
  RADIUS,
} from '@/constants/theme';
import { SCREEN_PADDING } from '@/constants/layout';
import * as rs from '@/lib/responsive';

const LIVE_STATS = [
  { label: 'Current Attendees', value: '3,247', color: COLORS.neonPink },
  { label: 'Check-ins/hour', value: '180', color: COLORS.electricBlue },
  { label: 'Revenue Today', value: '₹8.2L', color: COLORS.success },
  { label: 'Active Zones', value: '5/8', color: COLORS.warning },
];

const HOURLY_DATA = [
  { hour: '4PM', value: 0.15 },
  { hour: '5PM', value: 0.30 },
  { hour: '6PM', value: 0.55 },
  { hour: '7PM', value: 0.75 },
  { hour: '8PM', value: 0.90 },
  { hour: '9PM', value: 1.0 },
  { hour: '10PM', value: 0.85 },
  { hour: '11PM', value: 0.60 },
];

const AGE_BREAKDOWN = [
  { group: '18-24', percent: 42, color: COLORS.neonPink },
  { group: '25-34', percent: 35, color: COLORS.electricBlue },
  { group: '35-44', percent: 15, color: COLORS.royalPurple },
  { group: '45+', percent: 8, color: COLORS.cyanGlow },
];

const GENDER_SPLIT = [
  { label: 'Male', percent: 48, color: COLORS.electricBlue },
  { label: 'Female', percent: 47, color: COLORS.neonPink },
  { label: 'Other', percent: 5, color: COLORS.royalPurple },
];

const POPULAR_ZONES = [
  { name: 'Stage Area', count: 1200, percent: 0.37 },
  { name: 'Garba Arena', count: 890, percent: 0.27 },
  { name: 'Food Court', count: 450, percent: 0.14 },
  { name: 'VIP Lounge', count: 320, percent: 0.10 },
];

const GATE_TRAFFIC = [
  { gate: 'Gate 1', level: 'High', color: COLORS.danger },
  { gate: 'Gate 2', level: 'Medium', color: COLORS.warning },
  { gate: 'Gate 3', level: 'Low', color: COLORS.success },
];

const ALERTS = [
  { text: 'Gate 2 congestion detected', severity: 'warning' },
  { text: 'VIP parking 90% full', severity: 'danger' },
];

export default function Analytics() {
  const router = useRouter();

  return (
    <SafeAreaWrapper>
      <ScreenHeader
        title="Real-time Analytics"
        showBack
        onBack={() => router.back()}
      />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.titleSection}>
          <Text style={styles.subtitle}>Live event performance</Text>
          <View style={styles.liveBadge}>
            <View style={styles.pulsingDot} />
            <Text style={styles.liveText}>Live Now</Text>
          </View>
        </View>

        <View style={styles.statsGrid}>
          {LIVE_STATS.map((stat, idx) => (
            <GlassCard key={idx} style={styles.statCard} hasBorder={false}>
              <Text style={[styles.statValue, { color: stat.color }]}>{stat.value}</Text>
              <Text style={styles.statLabel}>{stat.label}</Text>
            </GlassCard>
          ))}
        </View>

        <SectionHeader title="Attendance Over Time" subtitle="Last 8 hours" showSeeAll={false} />
        <GlassCard style={styles.chartCard} hasBorder={false}>
          <View style={styles.chartContainer}>
            {HOURLY_DATA.map((bar, idx) => (
              <View key={idx} style={styles.barCol}>
                <View style={styles.barWrapper}>
                  <LinearGradient
                    colors={[COLORS.neonPink, COLORS.royalPurple]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 0, y: 1 }}
                    style={[styles.bar, { height: `${bar.value * 100}%` as any }]}
                  />
                </View>
                <Text style={styles.barLabel}>{bar.hour}</Text>
              </View>
            ))}
          </View>
        </GlassCard>

        <SectionHeader title="Demographics" showSeeAll={false} />
        <GlassCard style={styles.demoCard} hasBorder={false}>
          <Text style={styles.demoSubtitle}>Age Breakdown</Text>
          {AGE_BREAKDOWN.map((item, idx) => (
            <View key={idx} style={styles.demoRow}>
              <Text style={styles.demoLabel}>{item.group}</Text>
              <View style={styles.demoBarBg}>
                <View
                  style={[
                    styles.demoBarFill,
                    { width: `${item.percent}%` as any, backgroundColor: item.color },
                  ]}
                />
              </View>
              <Text style={styles.demoPercent}>{item.percent}%</Text>
            </View>
          ))}

          <Text style={[styles.demoSubtitle, { marginTop: SPACING.xl }]}>Gender Split</Text>
          <View style={styles.genderBarBg}>
            {GENDER_SPLIT.map((g, idx) => (
              <View
                key={idx}
                style={[
                  styles.genderSegment,
                  { width: `${g.percent}%` as any, backgroundColor: g.color },
                  idx === 0 && { borderTopLeftRadius: rs.ms(4), borderBottomLeftRadius: rs.ms(4) },
                  idx === GENDER_SPLIT.length - 1 && { borderTopRightRadius: rs.ms(4), borderBottomRightRadius: rs.ms(4) },
                ]}
              />
            ))}
          </View>
          <View style={styles.genderLabels}>
            {GENDER_SPLIT.map((g, idx) => (
              <View key={idx} style={styles.genderLabelItem}>
                <View style={[styles.genderDot, { backgroundColor: g.color }]} />
                <Text style={styles.genderLabelText}>{g.label} {g.percent}%</Text>
              </View>
            ))}
          </View>
        </GlassCard>

        <SectionHeader title="Popular Zones" showSeeAll={false} />
        {POPULAR_ZONES.map((zone, idx) => (
          <GlassCard key={idx} style={styles.zoneCard} hasBorder={false}>
            <View style={styles.zoneRow}>
              <Text style={styles.zoneName}>{zone.name}</Text>
              <Text style={styles.zoneCount}>{zone.count.toLocaleString()}</Text>
            </View>
            <View style={styles.zoneBarBg}>
              <LinearGradient
                colors={[COLORS.electricBlue, COLORS.cyanGlow]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={[styles.zoneBarFill, { width: `${zone.percent * 100}%` as any }]}
              />
            </View>
          </GlassCard>
        ))}

        <SectionHeader title="Entry Gate Traffic" showSeeAll={false} />
        <View style={styles.gateRow}>
          {GATE_TRAFFIC.map((gate, idx) => (
            <GlassCard key={idx} style={styles.gateCard} hasBorder={false}>
              <Text style={styles.gateName}>{gate.gate}</Text>
              <View style={[styles.gateLevelDot, { backgroundColor: gate.color }]} />
              <Text style={[styles.gateLevel, { color: gate.color }]}>{gate.level}</Text>
            </GlassCard>
          ))}
        </View>

        <SectionHeader title="Alerts" showSeeAll={false} />
        {ALERTS.map((alert, idx) => (
          <GlassCard key={idx} style={styles.alertCard} hasBorder={false}>
            <View style={styles.alertRow}>
              <View style={[
                styles.alertDot,
                { backgroundColor: alert.severity === 'danger' ? COLORS.danger : COLORS.warning },
              ]} />
              <Text style={styles.alertText}>{alert.text}</Text>
            </View>
          </GlassCard>
        ))}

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
    justifyContent: 'space-between',
    marginBottom: SPACING.xl,
  },
  subtitle: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.danger + '1A',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.chip,
    gap: SPACING.sm,
  },
  pulsingDot: {
    width: rs.ms(8),
    height: rs.ms(8),
    borderRadius: rs.ms(4),
    backgroundColor: COLORS.danger,
  },
  liveText: {
    ...TYPOGRAPHY.label,
    color: COLORS.danger,
    fontWeight: '600',
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.md,
    marginBottom: SPACING.xxl,
  },
  statCard: {
    width: '47.5%' as any,
    padding: SPACING.lg,
    alignItems: 'center',
  },
  statValue: {
    ...TYPOGRAPHY.title,
    fontWeight: '700',
  },
  statLabel: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    marginTop: rs.ms(2),
    textAlign: 'center',
  },
  chartCard: {
    padding: SPACING.lg,
    marginBottom: SPACING.xxl,
  },
  chartContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    height: rs.ms(120),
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
    fontSize: rs.fs(9),
  },
  demoCard: {
    padding: SPACING.xl,
    marginBottom: SPACING.xxl,
  },
  demoSubtitle: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textPrimary,
    fontWeight: '600',
    marginBottom: SPACING.md,
  },
  demoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  demoLabel: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    width: rs.ms(40),
  },
  demoBarBg: {
    flex: 1,
    height: rs.ms(8),
    backgroundColor: COLORS.stroke,
    borderRadius: rs.ms(4),
    overflow: 'hidden',
    marginHorizontal: SPACING.sm,
  },
  demoBarFill: {
    height: '100%',
    borderRadius: rs.ms(4),
  },
  demoPercent: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textPrimary,
    fontWeight: '600',
    width: rs.ms(32),
    textAlign: 'right',
  },
  genderBarBg: {
    flexDirection: 'row',
    height: rs.ms(12),
    borderRadius: rs.ms(6),
    overflow: 'hidden',
  },
  genderSegment: {
    height: '100%',
  },
  genderLabels: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: SPACING.lg,
    marginTop: SPACING.md,
  },
  genderLabelItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  genderDot: {
    width: rs.ms(8),
    height: rs.ms(8),
    borderRadius: rs.ms(4),
  },
  genderLabelText: {
    ...TYPOGRAPHY.label,
    color: COLORS.textSecondary,
  },
  zoneCard: {
    padding: SPACING.lg,
    marginBottom: SPACING.sm,
  },
  zoneRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: SPACING.sm,
  },
  zoneName: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textPrimary,
  },
  zoneCount: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  zoneBarBg: {
    height: rs.ms(6),
    backgroundColor: COLORS.stroke,
    borderRadius: rs.ms(3),
    overflow: 'hidden',
  },
  zoneBarFill: {
    height: '100%',
    borderRadius: rs.ms(3),
  },
  gateRow: {
    flexDirection: 'row',
    gap: SPACING.md,
    marginBottom: SPACING.xxl,
  },
  gateCard: {
    flex: 1,
    padding: SPACING.md,
    alignItems: 'center',
  },
  gateName: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    marginBottom: SPACING.sm,
  },
  gateLevelDot: {
    width: rs.ms(12),
    height: rs.ms(12),
    borderRadius: rs.ms(6),
    marginBottom: SPACING.xs,
  },
  gateLevel: {
    ...TYPOGRAPHY.label,
    fontWeight: '600',
  },
  alertCard: {
    padding: SPACING.lg,
    marginBottom: SPACING.sm,
  },
  alertRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  alertDot: {
    width: rs.ms(8),
    height: rs.ms(8),
    borderRadius: rs.ms(4),
    marginRight: SPACING.md,
  },
  alertText: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textPrimary,
    flex: 1,
  },
  bottomSpacer: { height: rs.ms(40) },
});
