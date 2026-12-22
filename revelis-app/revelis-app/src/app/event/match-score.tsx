import React, { useEffect, useState } from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import { Text } from '@/components/ui/AppText';
import Animated, {
  useSharedValue,
  useAnimatedProps,
  withTiming,
  Easing,
  useAnimatedStyle,
  withDelay,
  withSpring,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as haptics from '@/lib/haptics';
import { COLORS, GRADIENTS, TYPOGRAPHY, SPACING, RADIUS, EFFECTS } from '@/constants/theme';
import { SCREEN_PADDING } from '@/constants/layout';
import {
  GlassCard,
  GradientButton,
  SafeAreaWrapper,
  ScreenHeader,
} from '@/components/ui';
import { IconBack, ReveliLogo } from '@/components/icons';
import { userService } from '@/services';
import { useAuthStore } from '@/stores/auth.store';
import type { MatchScoreBreakdown } from '@/types';
import * as rs from '@/lib/responsive';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const RING_SIZE = 200;
const STROKE_WIDTH = 10;
const RING_RADIUS = (RING_SIZE - STROKE_WIDTH) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

interface BreakdownItem {
  key: keyof Omit<MatchScoreBreakdown, 'total'>;
  label: string;
  description: string;
  color: string;
  icon: string;
}

const BREAKDOWN_ITEMS: BreakdownItem[] = [
  { key: 'musicTaste', label: 'Music taste', description: 'Your playlist matches this event\'s vibe', color: COLORS.neonPink, icon: 'music' },
  { key: 'socialVibe', label: 'Social vibe', description: 'Your energy level fits the crowd', color: COLORS.royalPurple, icon: 'people' },
  { key: 'locationFit', label: 'Location fit', description: 'Venue is close to your area', color: COLORS.electricBlue, icon: 'location' },
  { key: 'budgetFit', label: 'Budget fit', description: 'Pricing matches your range', color: COLORS.cyanGlow, icon: 'wallet' },
  { key: 'friendsGoing', label: 'Friends going', description: 'People you know will be there', color: COLORS.success, icon: 'friends' },
];

export default function MatchScoreScreen() {
  const { eventId } = useLocalSearchParams<{ eventId: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuthStore();

  const [breakdown, setBreakdown] = useState<MatchScoreBreakdown | null>(null);
  const ringProgress = useSharedValue(0);
  const scoreOpacity = useSharedValue(0);

  useEffect(() => {
    if (!user || !eventId) return;
    (async () => {
      const data = await userService.getMatchScore(user.id, eventId);
      setBreakdown(data);
      ringProgress.value = withTiming(data.total / 100, {
        duration: 1200,
        easing: Easing.bezierFn(0.25, 0.1, 0.25, 1),
      });
      scoreOpacity.value = withDelay(400, withSpring(1));
      haptics.success();
    })();
  }, [eventId, user]);

  const animatedCircleProps = useAnimatedProps(() => ({
    strokeDashoffset: CIRCUMFERENCE * (1 - ringProgress.value),
  }));

  const scoreStyle = useAnimatedStyle(() => ({
    opacity: scoreOpacity.value,
    transform: [{ scale: scoreOpacity.value }],
  }));

  const total = breakdown?.total ?? 0;

  return (
    <SafeAreaWrapper>
      <ScreenHeader
        title="Why this event matches you"
        showBack
        onBack={() => router.back()}
        rightActions={<ReveliLogo size={rs.ms(28)} showGlow={false} />}
      />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.aiSubtitle}>
          AI calculated your compatibility with this event
        </Text>

        {/* Circular progress ring */}
        <View style={styles.ringContainer}>
          <Svg width={RING_SIZE} height={RING_SIZE}>
            <Circle
              cx={RING_SIZE / 2}
              cy={RING_SIZE / 2}
              r={RING_RADIUS}
              stroke={COLORS.stroke}
              strokeWidth={STROKE_WIDTH}
              fill="none"
            />
            <AnimatedCircle
              cx={RING_SIZE / 2}
              cy={RING_SIZE / 2}
              r={RING_RADIUS}
              stroke={COLORS.neonPink}
              strokeWidth={STROKE_WIDTH}
              fill="none"
              strokeLinecap="round"
              strokeDasharray={CIRCUMFERENCE}
              animatedProps={animatedCircleProps}
              rotation={-90}
              origin={`${RING_SIZE / 2}, ${RING_SIZE / 2}`}
            />
          </Svg>
          <Animated.View style={[styles.ringCenter, scoreStyle]}>
            <Text style={styles.scorePercent}>{total}%</Text>
            <Text style={styles.scoreLabel}>Match Score</Text>
          </Animated.View>
        </View>

        {total >= 90 && (
          <View style={styles.perfectBadge}>
            <Text style={styles.perfectBadgeText}>Perfect Match</Text>
          </View>
        )}

        {/* Breakdown */}
        <Text style={styles.breakdownTitle}>Here's why</Text>

        {breakdown && BREAKDOWN_ITEMS.map((item, index) => {
          const value = breakdown[item.key];
          return (
            <Animated.View
              key={item.key}
              style={[styles.breakdownRow]}
            >
              <GlassCard hasBorder={false} borderRadius={RADIUS.card}>
                <View style={styles.breakdownInner}>
                  <View style={styles.breakdownHeader}>
                    <View style={[styles.breakdownDot, { backgroundColor: item.color }]} />
                    <View style={styles.breakdownLabelWrap}>
                      <Text style={styles.breakdownLabel}>{item.label}</Text>
                      <Text style={styles.breakdownDesc}>{item.description}</Text>
                    </View>
                    <Text style={[styles.breakdownPercent, { color: item.color }]}>
                      {value}%
                    </Text>
                  </View>
                  <View style={styles.progressTrack}>
                    <View
                      style={[
                        styles.progressFill,
                        {
                          width: `${value}%`,
                          backgroundColor: item.color,
                        },
                      ]}
                    />
                  </View>
                </View>
              </GlassCard>
            </Animated.View>
          );
        })}

        {/* AI Insight */}
        <View style={{ marginTop: SPACING.xl }}>
          <GlassCard borderColors={[...GRADIENTS.aiGlow]} borderRadius={RADIUS.card}>
            <View style={styles.insightCard}>
              <View style={styles.insightHeader}>
                <View style={styles.brainIcon}>
                  <Text style={styles.brainEmoji}>{'AI'}</Text>
                </View>
                <Text style={styles.insightTitle}>AI Insight</Text>
              </View>
              <Text style={styles.insightText}>
                Based on your interest DNA, music preferences, and social behaviour,
                this event is an exceptional match. Your friends are going, the venue
                is nearby, and the energy level aligns perfectly with your profile.
              </Text>
            </View>
          </GlassCard>
        </View>

        <View style={{ marginTop: SPACING.xxl, marginBottom: SPACING.xxxl }}>
          <GradientButton
            title="Book this event"
            onPress={() => router.back()}
            fullWidth
            size="lg"
          />
        </View>
      </ScrollView>
    </SafeAreaWrapper>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: SCREEN_PADDING,
    paddingBottom: rs.ms(40),
  },
  aiSubtitle: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.mutedText,
    textAlign: 'center',
    marginBottom: SPACING.xxl,
  },
  ringContainer: {
    alignSelf: 'center',
    width: RING_SIZE,
    height: RING_SIZE,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.xl,
  },
  ringCenter: {
    position: 'absolute',
    alignItems: 'center',
  },
  scorePercent: {
    fontSize: rs.fs(48),
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  scoreLabel: {
    ...TYPOGRAPHY.caption,
    color: COLORS.mutedText,
    marginTop: SPACING.xs,
  },
  perfectBadge: {
    alignSelf: 'center',
    backgroundColor: `${COLORS.neonPink}1A`,
    borderWidth: 1,
    borderColor: `${COLORS.neonPink}40`,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.full,
    marginBottom: SPACING.xxl,
  },
  perfectBadgeText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.neonPink,
    fontWeight: '600',
  },
  breakdownTitle: {
    ...TYPOGRAPHY.title,
    color: COLORS.textPrimary,
    marginBottom: SPACING.lg,
  },
  breakdownRow: {
    marginBottom: SPACING.md,
  },
  breakdownInner: {
    padding: SPACING.lg,
  },
  breakdownHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  breakdownDot: {
    width: rs.ms(10),
    height: rs.ms(10),
    borderRadius: rs.ms(5),
    marginRight: SPACING.md,
  },
  breakdownLabelWrap: {
    flex: 1,
  },
  breakdownLabel: {
    ...TYPOGRAPHY.bodySmall,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  breakdownDesc: {
    ...TYPOGRAPHY.caption,
    color: COLORS.mutedText,
    marginTop: rs.ms(2),
  },
  breakdownPercent: {
    ...TYPOGRAPHY.body,
    fontWeight: '700',
  },
  progressTrack: {
    height: rs.ms(6),
    borderRadius: rs.ms(3),
    backgroundColor: COLORS.stroke,
    overflow: 'hidden',
  },
  progressFill: {
    height: rs.ms(6),
    borderRadius: rs.ms(3),
  },
  insightCard: {
    padding: SPACING.lg,
  },
  insightHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    marginBottom: SPACING.md,
  },
  brainIcon: {
    width: rs.ms(28),
    height: rs.ms(28),
    borderRadius: rs.ms(14),
    backgroundColor: `${COLORS.neonPink}26`,
    justifyContent: 'center',
    alignItems: 'center',
  },
  brainEmoji: {
    fontSize: rs.fs(11),
    fontWeight: '700',
    color: COLORS.neonPink,
  },
  insightTitle: {
    ...TYPOGRAPHY.body,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  insightText: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
    lineHeight: rs.fs(22),
  },
});
