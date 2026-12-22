import React, { useState } from 'react';
import { View, ScrollView, Pressable, StyleSheet } from 'react-native';
import { Text } from '@/components/ui/AppText';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import * as haptics from '@/lib/haptics';
import { COLORS, GRADIENTS, TYPOGRAPHY, SPACING, RADIUS } from '@/constants/theme';
import { SCREEN_PADDING } from '@/constants/layout';
import {
  GlassCard,
  GradientText,
  GradientButton,
  SafeAreaWrapper,
  Chip,
  ScreenHeader,
} from '@/components/ui';
import { ReveliLogo, IconBack, IconClock, IconLocation } from '@/components/icons';
import { Sparkles, Bot } from 'lucide-react-native';
import * as rs from '@/lib/responsive';

const SparkleIcon = ({ size = 16, color = COLORS.neonPink }) => (
  <Sparkles size={size} color={color} strokeWidth={1.5} />
);

const BotIcon = ({ size = 20 }) => (
  <Bot size={size} color={COLORS.royalPurple} strokeWidth={1.5} />
);

/* ── data ── */
const PREFERENCE_PILLS = [
  'Romantic',
  'Friends',
  'Family',
  'Budget',
  'Premium',
  'Garba Night',
  'Comedy',
  'Music',
];

interface PlanEvent {
  dayTag: string;
  dayColor: string;
  title: string;
  subtitle: string;
  match: number;
  time: string;
  venue: string;
  price: number;
}

const PLAN_EVENTS: PlanEvent[] = [
  {
    dayTag: 'FRIDAY NIGHT',
    dayColor: COLORS.neonPink,
    title: 'Laugh Out Loud',
    subtitle: 'Standup Comedy Show',
    match: 87,
    time: '8:00 PM',
    venue: 'The Habitat, Ahmedabad',
    price: 499,
  },
  {
    dayTag: 'SATURDAY NIGHT',
    dayColor: COLORS.royalPurple,
    title: 'Moonlight Garba Fest',
    subtitle: 'Live DJ + Garba + VIP',
    match: 95,
    time: '9:30 PM',
    venue: 'GMDC Ground, Ahmedabad',
    price: 599,
  },
  {
    dayTag: 'SUNDAY',
    dayColor: COLORS.electricBlue,
    title: 'Blockbuster Watch',
    subtitle: 'Animal (Hindi)',
    match: 70,
    time: '6:15 PM',
    venue: 'PVR Acropolis, Ahmedabad',
    price: 250,
  },
];

const TOTAL_PRICE = PLAN_EVENTS.reduce((s, e) => s + e.price, 0);

export default function WhatsNextScreen() {
  const router = useRouter();
  const [selectedPill, setSelectedPill] = useState('Garba Night');

  return (
    <SafeAreaWrapper>
      <ScreenHeader
        title="Plan My Weekend"
        showBack
        onBack={() => router.back()}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Title ── */}
        <Animated.View entering={FadeInDown.delay(50).duration(400)}>
          <GradientText text="Plan my weekend" style={styles.pageTitle} />
          <Text style={styles.subtitle}>
            AI plans. Perfect vibe. Zero stress.
          </Text>
        </Animated.View>

        {/* ── AI Chat Bubble ── */}
        <Animated.View
          entering={FadeInDown.delay(120).duration(400)}
          style={styles.chatBubble}
        >
          <View style={styles.chatAvatarWrap}>
            <BotIcon size={rs.ms(28)} />
          </View>
          <View style={styles.chatContent}>
            <GlassCard hasBorder={false} borderRadius={RADIUS.card}>
              <View style={styles.chatInner}>
                <Text style={styles.chatText}>
                  Hey Arjun! What kind of weekend do you want?
                </Text>
                <Text style={styles.chatTime}>9:41 PM</Text>
              </View>
            </GlassCard>
          </View>
        </Animated.View>

        {/* ── Preference Pills ── */}
        <Animated.View entering={FadeInDown.delay(200).duration(400)}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.pillsRow}
          >
            {PREFERENCE_PILLS.map((pill) => (
              <Chip
                key={pill}
                label={pill}
                isSelected={selectedPill === pill}
                onPress={() => {
                  setSelectedPill(pill);
                }}
              />
            ))}
          </ScrollView>
        </Animated.View>

        {/* ── AI Response Card ── */}
        <Animated.View entering={FadeInDown.delay(300).duration(400)}>
          <GlassCard borderColors={[...GRADIENTS.neonBorder]} borderRadius={RADIUS.card}>
            <View style={styles.aiResponseHeader}>
              <SparkleIcon size={rs.ms(18)} color={COLORS.neonPink} />
              <View style={{ flex: 1, marginLeft: SPACING.sm }}>
                <Text style={styles.aiResponseTitle}>
                  Here's your AI weekend plan
                </Text>
                <Text style={styles.aiResponseSub}>
                  Curated just for your vibe and preferences.
                </Text>
              </View>
            </View>

            {/* ── Plan Items ── */}
            {PLAN_EVENTS.map((event, index) => (
              <Animated.View
                key={event.title}
                entering={FadeInDown.delay(380 + index * 80).duration(350)}
              >
                <View style={styles.planItem}>
                  {/* Day tag */}
                  <View style={[styles.dayTag, { backgroundColor: `${event.dayColor}20` }]}>
                    <Text style={[styles.dayTagText, { color: event.dayColor }]}>
                      {event.dayTag}
                    </Text>
                  </View>

                  <View style={styles.planItemBody}>
                    <View style={styles.planItemTitleRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.planItemTitle}>{event.title}</Text>
                        <Text style={styles.planItemSubtitle}>{event.subtitle}</Text>
                      </View>
                      {/* Match badge */}
                      <LinearGradient
                        colors={event.match >= 90 ? ['#32E875', '#2C7BFF'] : ['#FFB84D', '#FF3E9E']}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={styles.matchBadge}
                      >
                        <Text style={styles.matchBadgeText}>{event.match}% Match</Text>
                      </LinearGradient>
                    </View>

                    <View style={styles.planItemMeta}>
                      <View style={styles.metaItem}>
                        <IconClock size={rs.ms(12)} color={COLORS.mutedText} />
                        <Text style={styles.metaText}>{event.time}</Text>
                      </View>
                      <View style={styles.metaItem}>
                        <IconLocation size={rs.ms(12)} color={COLORS.mutedText} />
                        <Text style={styles.metaText}>{event.venue}</Text>
                      </View>
                    </View>

                    <Text style={styles.planItemPrice}>
                      {'₹'}{event.price}
                    </Text>
                  </View>

                  {/* Separator except last */}
                  {index < PLAN_EVENTS.length - 1 && (
                    <View style={styles.separator} />
                  )}
                </View>
              </Animated.View>
            ))}

            {/* ── Total Row ── */}
            <View style={styles.totalRow}>
              <View>
                <Text style={styles.totalLabel}>Total for the weekend</Text>
                <Text style={styles.totalSub}>
                  3 events {'·'} 2 days {'·'} Endless memories
                </Text>
              </View>
              <Text style={styles.totalPrice}>{'₹'}{TOTAL_PRICE.toLocaleString('en-IN')}</Text>
            </View>
          </GlassCard>
        </Animated.View>

        {/* ── CTA ── */}
        <Animated.View
          entering={FadeInDown.delay(650).duration(400)}
          style={styles.ctaWrap}
        >
          <GradientButton
            title="Book Full Plan"
            onPress={() => {
              // navigate to booking flow
            }}
            fullWidth
            size="lg"
          />
          <Text style={styles.ctaSub}>
            Save time. Book all in one go.
          </Text>
        </Animated.View>

        <View style={{ height: rs.ms(40) }} />
      </ScrollView>
    </SafeAreaWrapper>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: SCREEN_PADDING,
    paddingBottom: rs.ms(40),
  },
  pageTitle: {
    fontSize: rs.fs(32),
    fontWeight: '700',
    lineHeight: rs.fs(40),
  },
  subtitle: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.mutedText,
    marginTop: SPACING.xs,
    marginBottom: SPACING.xl,
  },

  /* Chat bubble */
  chatBubble: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: SPACING.lg,
  },
  chatAvatarWrap: {
    width: rs.ms(36),
    height: rs.ms(36),
    borderRadius: rs.ms(18),
    backgroundColor: `${COLORS.royalPurple}20`,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.sm,
    marginTop: rs.ms(2),
  },
  chatContent: {
    flex: 1,
  },
  chatInner: {
    padding: SPACING.lg,
  },
  chatText: {
    ...TYPOGRAPHY.body,
    color: COLORS.textPrimary,
  },
  chatTime: {
    ...TYPOGRAPHY.label,
    color: COLORS.mutedText,
    marginTop: SPACING.sm,
  },

  /* Pills */
  pillsRow: {
    gap: SPACING.sm,
    paddingBottom: SPACING.xl,
  },

  /* AI response */
  aiResponseHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: SPACING.lg,
    paddingBottom: SPACING.md,
  },
  aiResponseTitle: {
    ...TYPOGRAPHY.body,
    color: COLORS.textPrimary,
    fontWeight: '600',
  },
  aiResponseSub: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    marginTop: rs.ms(2),
  },

  /* Plan item */
  planItem: {
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
  },
  dayTag: {
    alignSelf: 'flex-start',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.full,
    marginBottom: SPACING.sm,
  },
  dayTagText: {
    ...TYPOGRAPHY.label,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  planItemBody: {},
  planItemTitleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  planItemTitle: {
    ...TYPOGRAPHY.body,
    color: COLORS.textPrimary,
    fontWeight: '600',
  },
  planItemSubtitle: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    marginTop: rs.ms(2),
  },
  matchBadge: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: rs.ms(3),
    borderRadius: RADIUS.full,
    marginLeft: SPACING.sm,
  },
  matchBadgeText: {
    ...TYPOGRAPHY.label,
    color: COLORS.white,
    fontWeight: '700',
  },
  planItemMeta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.lg,
    marginTop: SPACING.sm,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs.ms(4),
  },
  metaText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.mutedText,
  },
  planItemPrice: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.neonPink,
    fontWeight: '700',
    marginTop: SPACING.sm,
  },
  separator: {
    height: rs.ms(1),
    backgroundColor: COLORS.stroke,
    marginTop: SPACING.md,
    opacity: 0.5,
  },

  /* Total */
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.lg,
    borderTopWidth: 1,
    borderTopColor: COLORS.stroke,
    marginTop: SPACING.sm,
  },
  totalLabel: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textPrimary,
    fontWeight: '600',
  },
  totalSub: {
    ...TYPOGRAPHY.label,
    color: COLORS.mutedText,
    marginTop: rs.ms(2),
  },
  totalPrice: {
    ...TYPOGRAPHY.title,
    color: COLORS.neonPink,
    fontWeight: '700',
  },

  /* CTA */
  ctaWrap: {
    marginTop: SPACING.xl,
    alignItems: 'center',
  },
  ctaSub: {
    ...TYPOGRAPHY.caption,
    color: COLORS.mutedText,
    marginTop: SPACING.sm,
    textAlign: 'center',
  },
});
