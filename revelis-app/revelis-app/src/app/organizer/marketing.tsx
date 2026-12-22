import React, { useState } from 'react';
import { View, ScrollView, Switch, StyleSheet } from 'react-native';
import { Text, TextInput } from '@/components/ui/AppText';
import { useRouter } from 'expo-router';
import SafeAreaWrapper from '@/components/ui/SafeAreaWrapper';
import ScreenHeader from '@/components/ui/ScreenHeader';
import GlassCard from '@/components/ui/GlassCard';
import GradientButton from '@/components/ui/GradientButton';
import SectionHeader from '@/components/ui/SectionHeader';
import {
  COLORS,
  TYPOGRAPHY,
  FONTS,
  SPACING,
  RADIUS,
} from '@/constants/theme';
import { SCREEN_PADDING } from '@/constants/layout';
import * as rs from '@/lib/responsive';

const OVERVIEW_STATS = [
  { label: 'Active Campaigns', value: '2', color: COLORS.neonPink },
  { label: 'Total Reach', value: '45K', color: COLORS.electricBlue },
  { label: 'Conversions', value: '1,247', color: COLORS.success },
];

const ACTIVE_CAMPAIGNS = [
  { id: '1', name: 'Early Bird Push', reached: '12K', bookings: 340, status: 'Active' },
  { id: '2', name: 'Garba Lovers Target', reached: '33K', bookings: 907, status: 'Active' },
];

const AI_RECOMMENDATIONS = [
  'Target college students aged 18-24 in SG Highway area',
  'Best posting time: 7 PM - 9 PM on weekdays',
  'Use video content for 3x higher engagement',
];

const CHANNELS = [
  { label: 'Push Notifications', key: 'push' },
  { label: 'In-App Banner', key: 'inapp' },
  { label: 'Email', key: 'email' },
  { label: 'SMS', key: 'sms' },
];

export default function Marketing() {
  const router = useRouter();
  const [campaignName, setCampaignName] = useState('');
  const [targetAudience, setTargetAudience] = useState('');
  const [budget, setBudget] = useState('');
  const [duration, setDuration] = useState('');
  const [channelState, setChannelState] = useState<Record<string, boolean>>({
    push: true,
    inapp: true,
    email: false,
    sms: false,
  });

  const toggleChannel = (key: string) => {
    setChannelState((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <SafeAreaWrapper>
      <ScreenHeader
        title="AI Marketing Toolkit"
        showBack
        onBack={() => router.back()}
      />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.titleSection}>
          <Text style={styles.subtitle}>Reach the right audience</Text>
          <Text style={styles.sparkle}>*</Text>
        </View>

        <SectionHeader title="Campaign Overview" showSeeAll={false} />
        <View style={styles.overviewRow}>
          {OVERVIEW_STATS.map((stat, idx) => (
            <GlassCard key={idx} style={styles.overviewCard} hasBorder={false}>
              <Text style={[styles.overviewValue, { color: stat.color }]}>{stat.value}</Text>
              <Text style={styles.overviewLabel}>{stat.label}</Text>
            </GlassCard>
          ))}
        </View>

        <SectionHeader title="Active Campaigns" showSeeAll={false} />
        {ACTIVE_CAMPAIGNS.map((campaign) => (
          <GlassCard key={campaign.id} style={styles.campaignCard} hasBorder={false}>
            <View style={styles.campaignHeader}>
              <Text style={styles.campaignName}>{campaign.name}</Text>
              <View style={styles.activeBadge}>
                <Text style={styles.activeBadgeText}>{campaign.status}</Text>
              </View>
            </View>
            <View style={styles.campaignStats}>
              <View style={styles.campaignStat}>
                <Text style={styles.campaignStatValue}>{campaign.reached}</Text>
                <Text style={styles.campaignStatLabel}>Reached</Text>
              </View>
              <View style={styles.campaignStatDivider} />
              <View style={styles.campaignStat}>
                <Text style={styles.campaignStatValue}>{campaign.bookings}</Text>
                <Text style={styles.campaignStatLabel}>Bookings</Text>
              </View>
            </View>
          </GlassCard>
        ))}

        <SectionHeader title="AI Recommendations" showSeeAll={false} />
        <GlassCard style={styles.recCard} hasBorder>
          {AI_RECOMMENDATIONS.map((rec, idx) => (
            <View key={idx} style={styles.recRow}>
              <View style={styles.recDot} />
              <Text style={styles.recText}>{rec}</Text>
            </View>
          ))}
        </GlassCard>

        <SectionHeader title="Create Campaign" showSeeAll={false} />
        <GlassCard style={styles.formCard} hasBorder={false}>
          <Text style={styles.fieldLabel}>Campaign Name</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter campaign name"
            placeholderTextColor={COLORS.mutedText}
            value={campaignName}
            onChangeText={setCampaignName}
            accessibilityLabel="Campaign Name"
          />
          <Text style={styles.fieldLabel}>Target Audience</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. 18-24, Ahmedabad"
            placeholderTextColor={COLORS.mutedText}
            value={targetAudience}
            onChangeText={setTargetAudience}
            accessibilityLabel="Target Audience"
          />
          <View style={styles.dateRow}>
            <View style={styles.dateCol}>
              <Text style={styles.fieldLabel}>Budget</Text>
              <TextInput
                style={styles.input}
                placeholder="₹5,000"
                placeholderTextColor={COLORS.mutedText}
                value={budget}
                onChangeText={setBudget}
                keyboardType="number-pad"
                accessibilityLabel="Budget"
              />
            </View>
            <View style={styles.dateCol}>
              <Text style={styles.fieldLabel}>Duration</Text>
              <TextInput
                style={styles.input}
                placeholder="7 days"
                placeholderTextColor={COLORS.mutedText}
                value={duration}
                onChangeText={setDuration}
                accessibilityLabel="Duration"
              />
            </View>
          </View>
        </GlassCard>

        <SectionHeader title="Marketing Channels" showSeeAll={false} />
        <GlassCard style={styles.channelsCard} hasBorder={false}>
          {CHANNELS.map((ch, idx) => (
            <View key={ch.key} style={[styles.channelRow, idx < CHANNELS.length - 1 && styles.channelBorder]}>
              <Text style={styles.channelLabel}>{ch.label}</Text>
              <Switch
                value={channelState[ch.key]}
                onValueChange={() => toggleChannel(ch.key)}
                trackColor={{ false: COLORS.stroke, true: COLORS.neonPink + '60' }}
                thumbColor={channelState[ch.key] ? COLORS.neonPink : COLORS.textSecondary}
                accessibilityRole="switch"
                accessibilityLabel={ch.label}
                accessibilityState={{checked: channelState[ch.key]}}
              />
            </View>
          ))}
        </GlassCard>

        <View style={styles.ctaWrap}>
          <GradientButton
            title="Launch Campaign"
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
  sparkle: {
    fontSize: rs.fs(24),
    color: COLORS.neonPink,
  },
  overviewRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginBottom: SPACING.xxl,
  },
  overviewCard: {
    flex: 1,
    padding: SPACING.md,
    alignItems: 'center',
  },
  overviewValue: {
    ...TYPOGRAPHY.title,
    fontWeight: '700',
  },
  overviewLabel: {
    ...TYPOGRAPHY.label,
    color: COLORS.textSecondary,
    marginTop: rs.ms(2),
    textAlign: 'center',
  },
  campaignCard: {
    padding: SPACING.lg,
    marginBottom: SPACING.md,
  },
  campaignHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  campaignName: {
    ...TYPOGRAPHY.body,
    color: COLORS.textPrimary,
    fontWeight: '600',
  },
  activeBadge: {
    backgroundColor: COLORS.success + '1A',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.chip,
  },
  activeBadgeText: {
    ...TYPOGRAPHY.label,
    color: COLORS.success,
    fontWeight: '600',
  },
  campaignStats: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  campaignStat: { flex: 1, alignItems: 'center' },
  campaignStatValue: {
    ...TYPOGRAPHY.body,
    color: COLORS.textPrimary,
    fontWeight: '700',
  },
  campaignStatLabel: {
    ...TYPOGRAPHY.label,
    color: COLORS.textSecondary,
    marginTop: rs.ms(2),
  },
  campaignStatDivider: {
    width: rs.ms(1),
    height: rs.ms(30),
    backgroundColor: COLORS.stroke,
  },
  recCard: {
    padding: SPACING.xl,
    marginBottom: SPACING.xxl,
  },
  recRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: SPACING.md,
  },
  recDot: {
    width: rs.ms(6),
    height: rs.ms(6),
    borderRadius: rs.ms(3),
    backgroundColor: COLORS.neonPink,
    marginTop: rs.ms(7),
    marginRight: SPACING.md,
  },
  recText: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
    flex: 1,
  },
  formCard: {
    padding: SPACING.xl,
    marginBottom: SPACING.xxl,
  },
  fieldLabel: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    fontWeight: '500',
    marginBottom: SPACING.sm,
    marginTop: SPACING.lg,
  },
  input: {
    backgroundColor: '#0D0D0F',
    borderRadius: rs.ms(14),
    height: rs.ms(52),
    borderWidth: 1,
    borderColor: 'rgba(70,70,82,1)',
    paddingHorizontal: SPACING.lg,
    fontFamily: FONTS.medium,
    fontSize: rs.fs(15),
    color: COLORS.textPrimary,
  },
  dateRow: { flexDirection: 'row', gap: SPACING.md },
  dateCol: { flex: 1 },
  channelsCard: {
    padding: SPACING.lg,
    marginBottom: SPACING.xxl,
  },
  channelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: SPACING.md,
  },
  channelBorder: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.stroke,
  },
  channelLabel: {
    ...TYPOGRAPHY.body,
    color: COLORS.textPrimary,
  },
  ctaWrap: { marginBottom: SPACING.xl },
  bottomSpacer: { height: rs.ms(40) },
});
