import React, { useState } from 'react';
import { View, Pressable, StyleSheet, ScrollView } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import Animated, {
  useSharedValue, useAnimatedStyle, withTiming, withSpring, FadeIn, FadeOut,
} from 'react-native-reanimated';
import * as haptics from '@/lib/haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Moon, Users, UserRound, PartyPopper, Coffee, Zap, Flame,
  Compass, Wallet, Gem, Crown, Sparkles, Heart, Headphones, ArrowLeft,
} from 'lucide-react-native';
import { useAuthStore } from '@/stores/auth.store';
import { COLORS, SPACING, FONTS, EFFECTS, HOLO_SHIMMER } from '@/constants/theme';
import * as rs from '@/lib/responsive';

type IconType = React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;

interface Option {
  id: string;
  label: string;
  sub?: string;
  Icon: IconType;
}

interface Question {
  key: string;
  title: string;
  caption: string;
  options: Option[];
}

// Each question maps to an InterestDNA dimension used by vibe matching.
const QUESTIONS: Question[] = [
  {
    key: 'socialVibe',
    title: 'How do you show up?',
    caption: 'Your default social setting',
    options: [
      { id: 'introvert', label: 'Introvert', sub: 'I recharge solo', Icon: Moon },
      { id: 'ambivert', label: 'Ambivert', sub: 'Depends on the night', Icon: UserRound },
      { id: 'extrovert', label: 'Extrovert', sub: 'The more the merrier', Icon: PartyPopper },
    ],
  },
  {
    key: 'energyLevel',
    title: "What's your ideal energy?",
    caption: 'The pace of your perfect night',
    options: [
      { id: 'chill', label: 'Chill', sub: 'Lounge & good talks', Icon: Coffee },
      { id: 'moderate', label: 'Balanced', sub: 'A bit of everything', Icon: Zap },
      { id: 'high-energy', label: 'High energy', sub: 'Dance till dawn', Icon: Flame },
    ],
  },
  {
    key: 'groupSize',
    title: 'Who do you roll with?',
    caption: 'Your go-to crew size',
    options: [
      { id: 'solo', label: 'Solo', sub: 'Just me, vibing', Icon: Compass },
      { id: 'duo', label: 'Duo', sub: 'Me + my person', Icon: Heart },
      { id: 'small-group', label: 'Small group', sub: '3–5 close ones', Icon: Users },
      { id: 'crowd', label: 'Big crowd', sub: 'The whole squad', Icon: PartyPopper },
    ],
  },
  {
    key: 'budgetRange',
    title: 'Your typical spend?',
    caption: 'Per night out',
    options: [
      { id: 'budget', label: 'Budget', sub: 'Under ₹1k', Icon: Wallet },
      { id: 'mid', label: 'Mid-range', sub: '₹1k–3k', Icon: Sparkles },
      { id: 'premium', label: 'Premium', sub: '₹3k–7k', Icon: Gem },
      { id: 'luxury', label: 'Luxury', sub: 'Sky is the limit', Icon: Crown },
    ],
  },
  {
    key: 'weekendMood',
    title: 'Pick your weekend mood',
    caption: 'When the week is finally over',
    options: [
      { id: 'discover', label: 'Discover something new', Icon: Compass },
      { id: 'music', label: 'Lose myself in music', Icon: Headphones },
      { id: 'cozy', label: 'Cozy & low-key', Icon: Coffee },
      { id: 'social', label: 'Be where the people are', Icon: Users },
    ],
  },
];

// The "build your DNA" flow spans the vibe questions plus the interest-pick
// screen, so progress runs across all of them (interest-dna is the final step).
export const DNA_TOTAL_STEPS = QUESTIONS.length + 1;

export default function VibeQuestionnaireScreen() {
  const insets = useSafeAreaInsets();
  const { setVibeAnswers } = useAuthStore();
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});

  const progress = useSharedValue(1 / DNA_TOTAL_STEPS);
  const progressStyle = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` }));

  const question = QUESTIONS[index];
  const isLast = index === QUESTIONS.length - 1;
  const selected = answers[question.key];

  const goTo = (next: number) => {
    setIndex(next);
    progress.value = withTiming((next + 1) / DNA_TOTAL_STEPS, { duration: 300 });
  };

  const handleBack = () => {
    haptics.tap();
    if (index === 0) {
      router.back();
    } else {
      goTo(index - 1);
    }
  };

  const handleSelect = (optionId: string) => {
    haptics.tap();
    const nextAnswers = { ...answers, [question.key]: optionId };
    setAnswers(nextAnswers);
    if (isLast) {
      // Final answer auto-advances into the interest step, just like the others.
      setVibeAnswers(nextAnswers);
      setTimeout(() => {
        haptics.success();
        router.push('/(auth)/interest-dna');
      }, 220);
    } else {
      setTimeout(() => goTo(index + 1), 220);
    }
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      {/* Header with progress */}
      <View style={styles.header}>
        <Pressable onPress={handleBack} style={styles.backBtn}>
          <ArrowLeft size={rs.ms(20)} color={COLORS.textPrimary} strokeWidth={2} />
        </Pressable>
        <View style={styles.progressTrack}>
          <Animated.View style={[styles.progressFillWrap, progressStyle]}>
            <LinearGradient
              colors={[...HOLO_SHIMMER]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.progressFill}
            />
          </Animated.View>
        </View>
        <Text style={styles.stepText}>
          {index + 1}/{DNA_TOTAL_STEPS}
        </Text>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 120 }]}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        <Animated.View key={question.key} entering={FadeIn.duration(260)} exiting={FadeOut.duration(120)}>
          <View style={styles.titleBlock}>
            <Text style={styles.caption}>{question.caption}</Text>
            <Text style={styles.title}>{question.title}</Text>
          </View>

          <View style={styles.options}>
            {question.options.map((opt) => (
              <OptionRow
                key={opt.id}
                option={opt}
                active={selected === opt.id}
                onPress={() => handleSelect(opt.id)}
              />
            ))}
          </View>
        </Animated.View>
      </ScrollView>

    </View>
  );
}

function OptionRow({
  option,
  active,
  onPress,
}: {
  option: Option;
  active: boolean;
  onPress: () => void;
}) {
  const scale = useSharedValue(1);
  const scaleStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const handlePress = () => {
    scale.value = withSpring(0.96, { damping: 14, stiffness: 400 });
    setTimeout(() => {
      scale.value = withSpring(1, { damping: 14, stiffness: 400 });
    }, 110);
    onPress();
  };

  const { Icon } = option;

  return (
    <Animated.View style={scaleStyle}>
      <Pressable onPress={handlePress}>
        <View style={[styles.option, active ? styles.optionActive : styles.optionDefault]}>
          {active && (
            <LinearGradient
              colors={['rgba(255, 79, 163, 0)', '#FF4FA3', 'rgba(255, 79, 163, 0)']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.topBorderLine}
            />
          )}
          <View style={[styles.optionIcon, active && styles.optionIconActive]}>
            <Icon size={rs.ms(20)} color={active ? '#FFFFFF' : COLORS.textSecondary} strokeWidth={1.6} />
          </View>
          <View style={styles.optionBody}>
            <Text style={[styles.optionLabel, active && styles.optionLabelActive]}>
              {option.label}
            </Text>
            {option.sub ? <Text style={styles.optionSub}>{option.sub}</Text> : null}
          </View>
          <View style={[styles.radio, active && styles.radioActive]}>
            {active && <View style={styles.radioDot} />}
          </View>
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.appBlack },
  scroll: { paddingHorizontal: rs.ms(24) },

  header: {
    flexDirection: 'row', alignItems: 'center', gap: rs.ms(12),
    paddingHorizontal: rs.ms(24), paddingVertical: SPACING.lg,
  },
  backBtn: {
    width: rs.ms(40), height: rs.ms(40), borderRadius: rs.ms(12),
    backgroundColor: EFFECTS.glassFill,
    borderWidth: 1, borderColor: COLORS.stroke,
    justifyContent: 'center', alignItems: 'center',
  },

  progressTrack: {
    flex: 1, height: rs.ms(6), borderRadius: rs.ms(3),
    backgroundColor: 'rgba(255,255,255,0.06)', overflow: 'hidden',
  },
  progressFillWrap: { height: rs.ms(6), borderRadius: rs.ms(3), overflow: 'hidden' },
  progressFill: { flex: 1, borderRadius: rs.ms(3) },
  stepText: {
    fontFamily: FONTS.medium, fontSize: rs.fs(13), color: COLORS.textSecondary,
    minWidth: rs.ms(34), textAlign: 'right',
  },

  titleBlock: { marginTop: SPACING.xl, marginBottom: SPACING.xl },
  caption: {
    fontFamily: FONTS.medium, fontSize: rs.fs(12), color: COLORS.neonPink,
    letterSpacing: 1, textTransform: 'uppercase', marginBottom: SPACING.xs,
  },
  title: {
    fontFamily: FONTS.semiBold, fontSize: rs.fs(28),
    color: COLORS.textPrimary, lineHeight: rs.fs(36),
  },

  options: { gap: rs.ms(12) },
  option: {
    flexDirection: 'row', alignItems: 'center', gap: rs.ms(14),
    borderRadius: rs.ms(16), padding: SPACING.lg, minHeight: rs.ms(68),
    overflow: 'hidden',
  },
  optionDefault: {
    backgroundColor: EFFECTS.glassFill,
    borderWidth: 1, borderColor: COLORS.stroke,
  },
  optionActive: {
    backgroundColor: '#0D0D0F',
    borderWidth: 1, borderColor: 'transparent',
  },
  topBorderLine: { position: 'absolute', top: 0, left: '10%', right: '10%', height: rs.ms(2) },
  optionIcon: {
    width: rs.ms(42), height: rs.ms(42), borderRadius: rs.ms(11),
    backgroundColor: 'rgba(255,255,255,0.04)',
    alignItems: 'center', justifyContent: 'center',
  },
  optionIconActive: { backgroundColor: 'rgba(255,79,163,0.12)' },
  optionBody: { flex: 1 },
  optionLabel: { fontFamily: FONTS.medium, fontSize: rs.fs(15), color: COLORS.textSecondary },
  optionLabelActive: { color: '#FFFFFF' },
  optionSub: {
    fontFamily: FONTS.regular, fontSize: rs.fs(12), color: COLORS.mutedText, marginTop: rs.ms(1),
  },
  radio: {
    width: rs.ms(22), height: rs.ms(22), borderRadius: rs.ms(11),
    borderWidth: 1.5, borderColor: COLORS.stroke,
    alignItems: 'center', justifyContent: 'center',
  },
  radioActive: { borderColor: COLORS.neonPink },
  radioDot: {
    width: rs.ms(11), height: rs.ms(11), borderRadius: rs.ms(6), backgroundColor: COLORS.neonPink,
  },
});
