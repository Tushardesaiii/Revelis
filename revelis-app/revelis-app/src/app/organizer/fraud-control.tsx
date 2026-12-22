import React, { useState } from 'react';
import { View, ScrollView, Switch, Pressable, StyleSheet } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { useRouter } from 'expo-router';
import SafeAreaWrapper from '@/components/ui/SafeAreaWrapper';
import ScreenHeader from '@/components/ui/ScreenHeader';
import GlassCard from '@/components/ui/GlassCard';
import GradientButton from '@/components/ui/GradientButton';
import SectionHeader from '@/components/ui/SectionHeader';
import { IconSafety, IconBotDetect } from '@/components/icons';
import {
  COLORS,
  TYPOGRAPHY,
  SPACING,
  RADIUS,
} from '@/constants/theme';
import { SCREEN_PADDING } from '@/constants/layout';
import * as rs from '@/lib/responsive';

const DETECTION_STATS = [
  { label: 'Bots Blocked', value: '23', color: COLORS.danger },
  { label: 'Suspicious Accounts', value: '5', color: COLORS.warning },
  { label: 'Duplicate Bookings', value: '2', color: COLORS.electricBlue },
  { label: 'Flagged Transactions', value: '1', color: COLORS.royalPurple },
];

interface Alert {
  id: string;
  text: string;
  risk: string;
  riskColor: string;
  time: string;
  action: string;
}

const RECENT_ALERTS: Alert[] = [
  { id: '1', text: 'Multiple bookings from same IP', risk: 'High', riskColor: COLORS.danger, time: '10 min ago', action: 'Review' },
  { id: '2', text: 'Unusual OTP attempts', risk: 'Medium', riskColor: COLORS.warning, time: '30 min ago', action: 'Dismissed' },
  { id: '3', text: 'Bulk ticket purchase pattern', risk: 'Medium', riskColor: COLORS.warning, time: '1 hour ago', action: 'Under review' },
];

const RULES = [
  { key: 'maxBookings', label: 'Max 5 bookings per phone' },
  { key: 'otpLimit', label: 'OTP rate limit (3/min)' },
  { key: 'deviceFingerprint', label: 'Device fingerprint check' },
  { key: 'ipRateLimit', label: 'IP rate limiting' },
];

const FRAUD_SCORES = [
  { event: 'Neon Garba Nights', score: 12, level: 'Low', color: COLORS.success },
  { event: 'Moonlight Garba Fest', score: 8, level: 'Low', color: COLORS.success },
];

export default function FraudControl() {
  const router = useRouter();
  const [ruleState, setRuleState] = useState<Record<string, boolean>>({
    maxBookings: true,
    otpLimit: true,
    deviceFingerprint: true,
    ipRateLimit: true,
  });

  const toggleRule = (key: string) => {
    setRuleState((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <SafeAreaWrapper>
      <ScreenHeader
        title="Fraud Control"
        showBack
        onBack={() => router.back()}
      />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.subtitle}>Bot detection and security</Text>

        <GlassCard style={styles.heroCard} hasBorder>
          <View style={styles.heroIconBg}>
            <IconSafety size={rs.ms(32)} color={COLORS.success} />
          </View>
          <Text style={styles.heroValue}>Low Risk</Text>
          <Text style={styles.heroLabel}>Threat Level</Text>
          <Text style={styles.heroDetail}>Last scan: 2 min ago</Text>
        </GlassCard>

        <SectionHeader title="Detection Summary" showSeeAll={false} />
        <View style={styles.statsGrid}>
          {DETECTION_STATS.map((stat, idx) => (
            <GlassCard key={idx} style={styles.statCard} hasBorder={false}>
              <Text style={[styles.statValue, { color: stat.color }]}>{stat.value}</Text>
              <Text style={styles.statLabel}>{stat.label}</Text>
            </GlassCard>
          ))}
        </View>

        <SectionHeader title="Recent Alerts" showSeeAll={false} />
        {RECENT_ALERTS.map((alert) => (
          <GlassCard key={alert.id} style={styles.alertCard} hasBorder={false}>
            <View style={styles.alertHeader}>
              <View style={styles.alertTextWrap}>
                <Text style={styles.alertText}>{alert.text}</Text>
                <Text style={styles.alertTime}>{alert.time}</Text>
              </View>
              <View style={[styles.riskBadge, { backgroundColor: alert.riskColor + '1A' }]}>
                <Text style={[styles.riskText, { color: alert.riskColor }]}>{alert.risk}</Text>
              </View>
            </View>
            <View style={styles.alertFooter}>
              <Pressable
                style={[
                  styles.actionButton,
                  alert.action === 'Review' && styles.reviewButton,
                ]}
                accessibilityRole="button"
                accessibilityLabel={alert.action}
              >
                <Text style={[
                  styles.actionText,
                  alert.action === 'Review' && styles.reviewText,
                ]}>
                  {alert.action}
                </Text>
              </Pressable>
            </View>
          </GlassCard>
        ))}

        <SectionHeader title="Bot Detection Rules" showSeeAll={false} />
        <GlassCard style={styles.rulesCard} hasBorder={false}>
          {RULES.map((rule, idx) => (
            <View key={rule.key} style={[styles.ruleRow, idx < RULES.length - 1 && styles.ruleBorder]}>
              <Text style={styles.ruleLabel}>{rule.label}</Text>
              <View style={styles.ruleRight}>
                <Text style={[styles.ruleStatus, { color: ruleState[rule.key] ? COLORS.success : COLORS.textSecondary }]}>
                  {ruleState[rule.key] ? 'Active' : 'Off'}
                </Text>
                <Switch
                  value={ruleState[rule.key]}
                  onValueChange={() => toggleRule(rule.key)}
                  trackColor={{ false: COLORS.stroke, true: COLORS.success + '60' }}
                  thumbColor={ruleState[rule.key] ? COLORS.success : COLORS.textSecondary}
                  accessibilityRole="switch"
                  accessibilityLabel={rule.label}
                  accessibilityState={{checked: ruleState[rule.key]}}
                />
              </View>
            </View>
          ))}
        </GlassCard>

        <SectionHeader title="Fraud Score" subtitle="By event" showSeeAll={false} />
        {FRAUD_SCORES.map((item, idx) => (
          <GlassCard key={idx} style={styles.scoreCard} hasBorder={false}>
            <View style={styles.scoreRow}>
              <Text style={styles.scoreName}>{item.event}</Text>
              <View style={styles.scoreRight}>
                <Text style={[styles.scoreValue, { color: item.color }]}>{item.score}/100</Text>
                <View style={[styles.scoreBadge, { backgroundColor: item.color + '1A' }]}>
                  <Text style={[styles.scoreBadgeText, { color: item.color }]}>{item.level}</Text>
                </View>
              </View>
            </View>
            <View style={styles.scoreBarBg}>
              <View
                style={[
                  styles.scoreBarFill,
                  {
                    width: `${item.score}%` as any,
                    backgroundColor: item.color,
                  },
                ]}
              />
            </View>
          </GlassCard>
        ))}

        <View style={styles.ctaWrap}>
          <GradientButton
            title="Run Full Scan"
            onPress={() => {}}
            fullWidth
            size="lg"
            icon={<IconBotDetect size={rs.ms(20)} color={COLORS.white} />}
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
    marginBottom: SPACING.xxl,
  },
  heroIconBg: {
    width: rs.ms(64),
    height: rs.ms(64),
    borderRadius: rs.ms(32),
    backgroundColor: COLORS.success + '1A',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  heroValue: {
    ...TYPOGRAPHY.sectionTitle,
    color: COLORS.success,
    fontWeight: '700',
  },
  heroLabel: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
    marginTop: SPACING.xs,
  },
  heroDetail: {
    ...TYPOGRAPHY.caption,
    color: COLORS.mutedText,
    marginTop: SPACING.sm,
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
  alertCard: {
    padding: SPACING.lg,
    marginBottom: SPACING.md,
  },
  alertHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  alertTextWrap: { flex: 1, marginRight: SPACING.md },
  alertText: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textPrimary,
    fontWeight: '500',
  },
  alertTime: {
    ...TYPOGRAPHY.caption,
    color: COLORS.mutedText,
    marginTop: rs.ms(2),
  },
  riskBadge: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.chip,
  },
  riskText: {
    ...TYPOGRAPHY.label,
    fontWeight: '600',
  },
  alertFooter: {
    flexDirection: 'row',
    marginTop: SPACING.md,
  },
  actionButton: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.chip,
    backgroundColor: COLORS.stroke,
  },
  reviewButton: {
    backgroundColor: COLORS.neonPink + '1A',
  },
  actionText: {
    ...TYPOGRAPHY.label,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  reviewText: {
    color: COLORS.neonPink,
  },
  rulesCard: {
    padding: SPACING.lg,
    marginBottom: SPACING.xxl,
  },
  ruleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: SPACING.md,
  },
  ruleBorder: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.stroke,
  },
  ruleLabel: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textPrimary,
    flex: 1,
  },
  ruleRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  ruleStatus: {
    ...TYPOGRAPHY.label,
    color: COLORS.success,
  },
  scoreCard: {
    padding: SPACING.lg,
    marginBottom: SPACING.sm,
  },
  scoreRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  scoreName: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textPrimary,
    fontWeight: '500',
    flex: 1,
  },
  scoreRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  scoreValue: {
    ...TYPOGRAPHY.body,
    fontWeight: '700',
  },
  scoreBadge: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: rs.ms(2),
    borderRadius: RADIUS.chip,
  },
  scoreBadgeText: {
    ...TYPOGRAPHY.label,
    fontWeight: '600',
  },
  scoreBarBg: {
    height: rs.ms(4),
    backgroundColor: COLORS.stroke,
    borderRadius: rs.ms(2),
    overflow: 'hidden',
  },
  scoreBarFill: {
    height: '100%',
    borderRadius: rs.ms(2),
  },
  ctaWrap: { marginTop: SPACING.xl, marginBottom: SPACING.xl },
  bottomSpacer: { height: rs.ms(40) },
});
