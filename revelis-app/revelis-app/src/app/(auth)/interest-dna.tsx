import React, { useState } from 'react';
import { View, Pressable, StyleSheet, ScrollView } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import {
  Music, Disc, Laugh, Film, Trophy, Moon,
  Theater, UtensilsCrossed, Palette, Gamepad2, Leaf, Mic,
  GraduationCap, Shirt, Baby, Users, ArrowLeft,
} from 'lucide-react-native';
import Animated, {
  useSharedValue, useAnimatedStyle, withSpring,
} from 'react-native-reanimated';
import * as haptics from '@/lib/haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuthStore } from '@/stores/auth.store';
import { COLORS, SPACING, FONTS, EFFECTS, HOLO_SHIMMER } from '@/constants/theme';
import { INTEREST_OPTIONS } from '@/constants/interests';
import OnboardingButton from '@/components/ui/OnboardingButton';
import { DNA_TOTAL_STEPS } from './vibe-questionnaire';
import * as rs from '@/lib/responsive';

const INTEREST_ICONS: Record<string, React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>> = {
  concerts: Music,
  garba: Disc,
  comedy: Laugh,
  movies: Film,
  sports: Trophy,
  nightlife: Moon,
  theatre: Theater,
  food: UtensilsCrossed,
  art: Palette,
  gaming: Gamepad2,
  wellness: Leaf,
  openmic: Mic,
  workshops: GraduationCap,
  fashion: Shirt,
  kidsfamily: Baby,
  networking: Users,
};

const INTERESTS = INTEREST_OPTIONS.map((o) => ({ ...o, Icon: INTEREST_ICONS[o.id] }));

const MIN_SELECT = 3;

const CHIP_H = 80;
const CHIP_R = 17;
// These must match the values used in the StyleSheet below so the two chips
// per row exactly fill the available width without overflowing.
const CHIP_GAP = rs.ms(10);   // matches grid.gap
const CHIP_H_PAD = rs.ms(24); // matches scroll.paddingHorizontal
// Compute once at module load; safe because the onboarding flow is portrait-locked.
// SCREEN_WIDTH is already Dimensions.get('window').width, captured at module load.
const CHIP_W = (rs.SCREEN_WIDTH - CHIP_H_PAD * 2 - CHIP_GAP) / 2;

export default function InterestDNAScreen() {
  // Reached two ways: as the final step of first-run onboarding (no params —
  // selections build the DNA and advance to city-select), or from Profile's
  // "Interest DNA" menu row (?edit=1) to change an already-onboarded user's
  // interests — there we persist to the backend and return to Profile instead.
  const params = useLocalSearchParams<{ edit?: string }>();
  const isEditMode = params.edit === '1';
  const { interests: savedInterests, setInterests, updateProfile } = useAuthStore();
  const [selected, setSelected] = useState<Set<string>>(() => new Set(savedInterests));
  const [saving, setSaving] = useState(false);
  const insets = useSafeAreaInsets();

  const toggle = (id: string) => {
    haptics.tap();
    setSelected(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const canContinue = selected.size >= MIN_SELECT;

  const handleContinue = async () => {
    if (!canContinue) return;
    const next = Array.from(selected);
    if (isEditMode) {
      setSaving(true);
      await updateProfile({ interests: next });
      setInterests(next);
      setSaving(false);
      haptics.success();
      router.back();
      return;
    }
    setInterests(next);
    router.push('/(auth)/city-select');
  };

  const handleBack = () => {
    haptics.tap();
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(auth)/profile-details');
    }
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
        {/* Header — progress bar for the onboarding flow, a plain title when
            editing from Profile (there's no "step" to show). */}
        <View style={styles.header}>
          <Pressable onPress={handleBack} style={styles.backBtn}>
            <ArrowLeft size={rs.ms(20)} color={COLORS.textPrimary} strokeWidth={2} />
          </Pressable>
          {isEditMode ? (
            <Text style={styles.editHeaderTitle}>Edit Interests</Text>
          ) : (
            <>
              <View style={styles.progressTrack}>
                <View style={styles.progressFillWrap}>
                  <LinearGradient
                    colors={[...HOLO_SHIMMER]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.progressFill}
                  />
                </View>
              </View>
              <Text style={styles.stepText}>
                {DNA_TOTAL_STEPS}/{DNA_TOTAL_STEPS}
              </Text>
            </>
          )}
        </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 120 }]}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        {/* Title */}
        <View style={styles.titleBlock}>
          <Text style={styles.title}>What's your vibe?</Text>
          <Text style={styles.subtitle}>
            Pick {MIN_SELECT}+ interests to build your DNA
          </Text>
        </View>

        {/* Grid */}
        <View style={styles.grid}>
          {INTERESTS.map(item => (
            <InterestChip
              key={item.id}
              Icon={item.Icon}
              label={item.label}
              selected={selected.has(item.id)}
              onPress={() => toggle(item.id)}
            />
          ))}
        </View>
      </ScrollView>

      {/* Fixed CTA */}
      <View style={[styles.ctaWrap, { paddingBottom: insets.bottom + 20 }]}>
        <OnboardingButton
          label={
            !canContinue
              ? `Select ${MIN_SELECT - selected.size} more`
              : saving
                ? 'Saving…'
                : isEditMode
                  ? 'Save Changes'
                  : 'Continue'
          }
          onPress={handleContinue}
          disabled={!canContinue || saving}
        />
      </View>
    </View>
  );
}

function InterestChip({ Icon, label, selected, onPress }: {
  Icon: React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
  label: string; selected: boolean; onPress: () => void;
}) {
  const scale = useSharedValue(1);
  const scaleStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const handlePress = () => {
    scale.value = withSpring(0.93, { damping: 12, stiffness: 400 });
    setTimeout(() => { scale.value = withSpring(1, { damping: 12, stiffness: 400 }); }, 100);
    onPress();
  };

  return (
    <Animated.View style={[styles.chipWrap, scaleStyle]}>
      <Pressable onPress={handlePress}>
        {selected ? (
          <View style={[styles.chip, styles.chipSelected]}>
            <LinearGradient
              colors={['rgba(163, 92, 255, 0)', '#A35CFF', 'rgba(163, 92, 255, 0)']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.topBorderLine}
            />
            <Icon size={rs.ms(24)} color="#FFFFFF" strokeWidth={1.5} />
            <Text style={[styles.chipLabel, styles.chipLabelSelected]}>{label}</Text>
          </View>
        ) : (
          <View style={[styles.chip, styles.chipDefault]}>
            <Icon size={rs.ms(24)} color={COLORS.textSecondary} strokeWidth={1.5} />
            <Text style={styles.chipLabel}>{label}</Text>
          </View>
        )}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.appBlack },
  scroll: { paddingHorizontal: CHIP_H_PAD },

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
  progressFillWrap: { width: '100%', height: rs.ms(6), borderRadius: rs.ms(3), overflow: 'hidden' },
  progressFill: { flex: 1, borderRadius: rs.ms(3) },
  stepText: {
    fontFamily: FONTS.medium, fontSize: rs.fs(13), color: COLORS.textSecondary,
    minWidth: rs.ms(34), textAlign: 'right',
  },
  editHeaderTitle: {
    flex: 1,
    fontFamily: FONTS.semiBold, fontSize: rs.fs(17), color: COLORS.textPrimary,
  },

  titleBlock: { marginTop: SPACING.xxl, marginBottom: SPACING.xxl },
  title: {
    fontFamily: FONTS.semiBold, fontSize: rs.fs(28),
    color: COLORS.textPrimary, lineHeight: rs.fs(36),
  },
  subtitle: {
    fontFamily: FONTS.regular, fontSize: rs.fs(14),
    color: COLORS.textSecondary, marginTop: SPACING.sm,
  },

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: CHIP_GAP },
  chipWrap: { width: CHIP_W },

  /* Unselected */
  chip: {
    width: CHIP_W, height: CHIP_H, borderRadius: CHIP_R,
    justifyContent: 'center', alignItems: 'center', gap: rs.ms(6),
  },
  chipDefault: {
    backgroundColor: EFFECTS.glassFill,
    borderWidth: 1, borderColor: COLORS.stroke,
  },

  /* Selected — top-center gradient line border */
  chipSelected: {
    backgroundColor: '#0D0D0F',
    borderWidth: 1,
    borderColor: 'transparent',
    overflow: 'hidden',
  },
  topBorderLine: {
    position: 'absolute',
    top: 0,
    left: '15%',
    right: '15%',
    height: rs.ms(2),
  },

  chipLabel: {
    fontFamily: FONTS.medium, fontSize: rs.fs(13),
    color: COLORS.textSecondary, textAlign: 'center',
  },
  chipLabelSelected: { color: '#FFFFFF' },

  ctaWrap: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    paddingHorizontal: rs.ms(24), paddingTop: rs.ms(16),
    backgroundColor: COLORS.appBlack,
    borderTopWidth: 1, borderTopColor: COLORS.stroke,
  },
  ctaGrad: {
    height: rs.ms(56), flexDirection: 'row',
    alignItems: 'center', justifyContent: 'center', gap: rs.ms(10),
  },
  ctaText: { fontFamily: FONTS.semiBold, fontSize: rs.fs(16), color: COLORS.white },
  ctaArrow: { fontSize: rs.fs(18), color: COLORS.white },
});
