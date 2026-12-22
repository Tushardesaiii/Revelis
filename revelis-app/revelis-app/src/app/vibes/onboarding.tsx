import React, { useState } from 'react';
import { View, ScrollView, Pressable, StyleSheet, Image, Dimensions } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import Animated, { FadeIn, useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated';
import * as haptics from '@/lib/haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import OnboardingButton from '@/components/ui/OnboardingButton';
import { IconCheck } from '@/components/icons';
import { COLORS, SPACING, FONTS, EFFECTS, HOLO_SHIMMER } from '@/constants/theme';
import { useVibesProfileStore } from '@/stores/vibesProfile.store';
import * as rs from '@/lib/responsive';

// The 5 vibe dimensions. `options` show first; selecting any tile reveals the
// (static, for now) `more` batch appended at the bottom — a lightweight
// "load more on select" drill-down.
const STEPS = [
  {
    id: 'music',
    title: "What's your sound?",
    subtitle: 'Pick the music that moves you.',
    options: ['Garba / Raas', 'Bollywood', 'EDM', 'Hip-Hop', 'Punjabi', 'Indie'],
    more: ['Techno', 'Sufi', 'Rock', 'Pop', 'Afrobeats', 'Classical', 'House', 'Trance'],
  },
  {
    id: 'events',
    title: 'What do you go out for?',
    subtitle: 'The events you never miss.',
    options: ['Concerts', 'Garba Nights', 'Comedy', 'Club Nights', 'Festivals'],
    more: ['Live Gigs', 'Theatre', 'Open Mic', 'Brunches', 'Watch Parties', 'Raves', 'Silent Disco'],
  },
  {
    id: 'crowd',
    title: 'Who do you roll with?',
    subtitle: 'Your ideal crew for a night out.',
    options: ['Solo explorer', 'Just us two', 'Small group', 'Big squad'],
    more: ['Meet new people', 'With family', 'Coworkers', 'College gang'],
  },
  {
    id: 'energy',
    title: "What's your night energy?",
    subtitle: 'How you like to vibe.',
    options: ['Chill lounge', 'Sing-along', 'High-energy dancefloor', 'Mosh pit'],
    more: ['Late-night', 'Sunset & early', 'Rave till dawn', 'VIP & bottles', 'Front row'],
  },
  {
    id: 'scenes',
    title: 'Your other vibes?',
    subtitle: 'Beyond the music.',
    options: ['Foodie', 'Travel', 'Fashion', 'Photography', 'Fitness'],
    more: ['Art', 'Gaming', 'Cafés', 'Nightlife', 'Sports', 'Standup', 'Pets', 'Tech'],
  },
];

// Curated search keywords per option → concept-matched stock photo. Demo only;
// swap for licensed artwork before production. Anything missing falls back to a
// slug derived from the label.
const IMG_KEYWORDS: Record<string, string> = {
  // music
  'Garba / Raas': 'garba,dance',
  Bollywood: 'bollywood,dance',
  EDM: 'edm,festival',
  'Hip-Hop': 'hiphop,rap',
  Punjabi: 'bhangra,punjabi',
  Indie: 'indie,band',
  Techno: 'techno,dj',
  Sufi: 'sufi,music',
  Rock: 'rock,concert',
  Pop: 'pop,concert',
  Afrobeats: 'afrobeat,drums',
  Classical: 'orchestra,classical',
  House: 'dj,club',
  Trance: 'trance,festival',
  // events
  Concerts: 'concert,crowd',
  'Garba Nights': 'garba,night',
  Comedy: 'standup,comedy',
  'Club Nights': 'nightclub,party',
  Festivals: 'festival,crowd',
  'Live Gigs': 'live,band',
  Theatre: 'theatre,stage',
  'Open Mic': 'microphone,stage',
  Brunches: 'brunch,food',
  'Watch Parties': 'sports,bar',
  Raves: 'rave,neon',
  'Silent Disco': 'headphones,party',
  // crowd
  'Solo explorer': 'solo,traveler',
  'Just us two': 'couple,date',
  'Small group': 'friends,group',
  'Big squad': 'crowd,friends',
  'Meet new people': 'people,party',
  'With family': 'family,celebration',
  Coworkers: 'colleagues,office',
  'College gang': 'students,college',
  // energy
  'Chill lounge': 'lounge,relax',
  'Sing-along': 'karaoke,singing',
  'High-energy dancefloor': 'dancefloor,party',
  'Mosh pit': 'moshpit,crowd',
  'Late-night': 'night,city',
  'Sunset & early': 'sunset,party',
  'Rave till dawn': 'rave,sunrise',
  'VIP & bottles': 'vip,champagne',
  'Front row': 'concert,stage',
  // scenes
  Foodie: 'food,gourmet',
  Travel: 'travel,landscape',
  Fashion: 'fashion,style',
  Photography: 'camera,photography',
  Fitness: 'fitness,gym',
  Art: 'art,gallery',
  Gaming: 'gaming,console',
  Cafés: 'cafe,coffee',
  Nightlife: 'nightlife,neon',
  Sports: 'sports,stadium',
  Standup: 'standup,microphone',
  Pets: 'pets,dog',
  Tech: 'technology,gadgets',
};

// Stable per-label seed so a tile keeps the same photo across re-renders.
const seedFor = (label: string) => {
  let h = 0;
  for (let i = 0; i < label.length; i++) h = (h * 31 + label.charCodeAt(i)) >>> 0;
  return h % 1000;
};

const stockImage = (label: string) => {
  const kw = IMG_KEYWORDS[label] ?? label.toLowerCase().replace(/[^a-z]+/g, ',');
  return `https://loremflickr.com/400/520/${encodeURIComponent(kw)}?lock=${seedFor(label)}`;
};

const COLS = 3;
const GRID_GAP = 10;
const SIDE_PAD = 24;
const TILE_W =
  (Dimensions.get('window').width - SIDE_PAD * 2 - GRID_GAP * (COLS - 1)) / COLS;
const TILE_H = TILE_W * 1.3;

export default function VibesOnboardingScreen() {
  const insets = useSafeAreaInsets();
  const setOnboarded = useVibesProfileStore((s) => s.setOnboarded);
  // Prefill with the user's saved vibe tags so re-opening this from the profile
  // is a true "update" (their current picks are already selected).
  const storedTags = useVibesProfileStore((s) => s.tags);
  const [stepIndex, setStepIndex] = useState(0);
  const [selected, setSelected] = useState<Record<string, string[]>>(() => ({ ...(storedTags ?? {}) }));

  const totalSteps = STEPS.length;
  const step = STEPS[stepIndex];
  const current = selected[step.id] ?? [];
  const isLast = stepIndex === STEPS.length - 1;
  const canContinue = current.length >= 1;
  const pct = ((stepIndex + 1) / totalSteps) * 100;

  // Reveal the extra batch once the user has picked at least one tile.
  const visibleOptions = current.length > 0 ? [...step.options, ...step.more] : step.options;

  const toggle = (opt: string) => {
    haptics.tap();
    setSelected((prev) => {
      const list = prev[step.id] ?? [];
      const next = list.includes(opt)
        ? list.filter((o) => o !== opt)
        : [...list, opt];
      return { ...prev, [step.id]: next };
    });
  };

  const goBack = () => {
    if (stepIndex === 0) {
      router.back();
      return;
    }
    setStepIndex((i) => i - 1);
  };

  const advance = () => {
    if (!canContinue) return;
    if (isLast) {
      // The store owns the backend sync (best-effort, and self-repairing on the
      // next syncFromServer), so the tags reach matching + profiles without this
      // screen issuing its own duplicate PATCH.
      setOnboarded(selected);
      router.back();
      return;
    }
    setStepIndex((i) => i + 1);
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      {/* Header with gradient progress bar — matches the auth onboarding */}
      <View style={styles.header}>
        <Pressable onPress={goBack} style={styles.backBtn} accessibilityRole="button" accessibilityLabel="Back">
          <Text style={styles.backArrow}>←</Text>
        </Pressable>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFillWrap, { width: `${pct}%` }]}>
            <LinearGradient
              colors={[...HOLO_SHIMMER]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.progressFill}
            />
          </View>
        </View>
        <Text style={styles.stepText}>
          {stepIndex + 1}/{totalSteps}
        </Text>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 120 }]}
        showsVerticalScrollIndicator={false}
        bounces={false}
        keyboardShouldPersistTaps="handled"
      >
          <Animated.View key={step.id} entering={FadeIn.duration(260)}>
            <View style={styles.titleBlock}>
              <Text style={styles.title}>{step.title}</Text>
              <Text style={styles.subtitle}>{step.subtitle}</Text>
            </View>

            <View style={styles.grid}>
              {visibleOptions.map((opt) => (
                <ImageTile
                  key={opt}
                  label={opt}
                  selected={current.includes(opt)}
                  onPress={() => toggle(opt)}
                />
              ))}
            </View>
          </Animated.View>
      </ScrollView>

      {/* Fixed CTA — same as the home onboarding */}
      <View style={[styles.ctaWrap, { paddingBottom: insets.bottom + 20 }]}>
        <OnboardingButton
          label={canContinue ? (isLast ? 'Done' : 'Continue') : 'Select at least 1'}
          onPress={advance}
          disabled={!canContinue}
        />
      </View>
    </View>
  );
}

function ImageTile({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const scale = useSharedValue(1);
  const scaleStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const handlePress = () => {
    scale.value = withSpring(0.94, { damping: 12, stiffness: 400 });
    setTimeout(() => {
      scale.value = withSpring(1, { damping: 12, stiffness: 400 });
    }, 100);
    onPress();
  };

  return (
    <Animated.View style={[styles.tileWrap, scaleStyle]}>
      <Pressable
        onPress={handlePress}
        accessibilityRole="button"
        accessibilityState={{ selected }}
        // Image-only UI — the label is exposed to assistive tech only.
        accessibilityLabel={label}
      >
        <View style={styles.tile}>
          <Image source={{ uri: stockImage(label) }} style={styles.tileImg} />
          {/* Dim unselected slightly so the selected ones pop. */}
          {!selected && <View style={styles.tileScrim} />}
          {selected && (
            <>
              <View style={styles.tileSelectedBorder} />
              <View style={styles.checkBadge}>
                <IconCheck size={rs.ms(13)} color="#FFFFFF" />
              </View>
            </>
          )}
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.appBlack },
  scroll: { paddingHorizontal: SIDE_PAD },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs.ms(12),
    paddingHorizontal: SIDE_PAD,
    paddingVertical: SPACING.lg,
  },
  backBtn: {
    width: rs.ms(40),
    height: rs.ms(40),
    borderRadius: rs.ms(12),
    backgroundColor: EFFECTS.glassFill,
    borderWidth: 1,
    borderColor: COLORS.stroke,
    justifyContent: 'center',
    alignItems: 'center',
  },
  backArrow: { fontSize: rs.fs(18), color: COLORS.textPrimary },
  progressTrack: {
    flex: 1,
    height: rs.ms(6),
    borderRadius: rs.ms(3),
    backgroundColor: 'rgba(255,255,255,0.06)',
    overflow: 'hidden',
  },
  progressFillWrap: { height: rs.ms(6), borderRadius: rs.ms(3), overflow: 'hidden' },
  progressFill: { flex: 1, borderRadius: rs.ms(3) },
  stepText: {
    fontFamily: FONTS.medium,
    fontSize: rs.fs(13),
    color: COLORS.textSecondary,
    minWidth: rs.ms(34),
    textAlign: 'right',
  },

  titleBlock: { marginTop: SPACING.xxl, marginBottom: SPACING.xl },
  title: {
    fontFamily: FONTS.semiBold,
    fontSize: rs.fs(28),
    color: COLORS.textPrimary,
    lineHeight: rs.fs(36),
  },
  subtitle: {
    fontFamily: FONTS.regular,
    fontSize: rs.fs(14),
    color: COLORS.textSecondary,
    marginTop: SPACING.sm,
  },

  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: GRID_GAP,
  },

  tileWrap: { width: TILE_W },
  tile: {
    width: TILE_W,
    height: TILE_H,
    borderRadius: rs.ms(16),
    overflow: 'hidden',
    backgroundColor: '#15151A',
  },
  tileImg: { width: '100%', height: '100%' },
  tileScrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  tileSelectedBorder: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: rs.ms(16),
    borderWidth: 2.5,
    borderColor: COLORS.neonPink,
  },
  checkBadge: {
    position: 'absolute',
    top: rs.ms(8),
    right: rs.ms(8),
    width: rs.ms(24),
    height: rs.ms(24),
    borderRadius: rs.ms(12),
    backgroundColor: COLORS.neonPink,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.35)',
  },

  ctaWrap: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: SIDE_PAD,
    paddingTop: rs.ms(16),
    backgroundColor: COLORS.appBlack,
    borderTopWidth: 1,
    borderTopColor: COLORS.stroke,
  },
});
