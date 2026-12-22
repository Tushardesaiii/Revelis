import React, { useState, useCallback, useMemo } from 'react';
import { View, ScrollView, Pressable, Image, Switch, StyleSheet } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  FadeInDown,
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import * as haptics from '@/lib/haptics';
import { COLORS, GRADIENTS, TYPOGRAPHY, SPACING, RADIUS, EFFECTS } from '@/constants/theme';
import { SCREEN_PADDING } from '@/constants/layout';
import {
  SafeAreaWrapper,
  GlassCard,
  GradientText,
  GradientButton,
  GlassBackButton,
} from '@/components/ui';
import {
  ReveliLogo,
  IconCheck,
  IconChevronRight,
  IconLocation,
  IconCalendar,
  IconLock,
} from '@/components/icons';
import * as rs from '@/lib/responsive';

/* ─── DATA ──────────────────────────────────────────────────────────── */

interface NightOption {
  day: number;
  dayName: string;
  date: string;
  month: string;
  isWeekend: boolean;
  isAiPick: boolean;
}

const NIGHTS: NightOption[] = [
  { day: 1, dayName: 'Mon', date: '22', month: 'Sep', isWeekend: false, isAiPick: true },
  { day: 2, dayName: 'Tue', date: '23', month: 'Sep', isWeekend: false, isAiPick: false },
  { day: 3, dayName: 'Wed', date: '24', month: 'Sep', isWeekend: false, isAiPick: false },
  { day: 4, dayName: 'Thu', date: '25', month: 'Sep', isWeekend: false, isAiPick: false },
  { day: 5, dayName: 'Fri', date: '26', month: 'Sep', isWeekend: false, isAiPick: true },
  { day: 6, dayName: 'Sat', date: '27', month: 'Sep', isWeekend: true, isAiPick: false },
  { day: 7, dayName: 'Sun', date: '28', month: 'Sep', isWeekend: true, isAiPick: false },
  { day: 8, dayName: 'Mon', date: '29', month: 'Sep', isWeekend: false, isAiPick: true },
  { day: 9, dayName: 'Tue', date: '30', month: 'Sep', isWeekend: false, isAiPick: false },
];

const AI_PICKS = [1, 5, 8];

interface PassOption {
  id: string;
  name: string;
  nights: number;
  price: number;
  originalPrice: number;
  tagline: string;
  saveBadge?: string;
  isPremium?: boolean;
  isAllNights?: boolean;
}

const PASS_OPTIONS: PassOption[] = [
  {
    id: '3night',
    name: '3 Night Saver',
    nights: 3,
    price: 2199,
    originalPrice: 2397,
    tagline: 'Pick any 3 nights + High energy nights',
    saveBadge: 'Save ₹198',
  },
  {
    id: '5night',
    name: '5 Night Premium',
    nights: 5,
    price: 3199,
    originalPrice: 3995,
    tagline: 'Pick any 5 nights + Premium garba experience',
    isPremium: true,
  },
  {
    id: 'full',
    name: 'Full Navratri Access',
    nights: 9,
    price: 5999,
    originalPrice: 7199,
    tagline: 'All 9 nights + Complete Navratri experience',
    saveBadge: 'Save ₹1,200',
    isAllNights: true,
  },
];

/* ─── COMPONENT ─────────────────────────────────────────────────────── */

export default function EventMultiNightScreen() {
  const { eventId } = useLocalSearchParams<{ eventId: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [selectedNights, setSelectedNights] = useState<number[]>([1, 2, 3, 5, 8]);
  const [selectedPass, setSelectedPass] = useState<string>('5night');
  const [aiRecommendation, setAiRecommendation] = useState(true);

  const currentPass = useMemo(
    () => PASS_OPTIONS.find((p) => p.id === selectedPass),
    [selectedPass],
  );

  const savings = useMemo(() => {
    if (!currentPass) return 0;
    return currentPass.originalPrice - currentPass.price;
  }, [currentPass]);

  const totalPrice = useMemo(() => {
    // For the reference: show ₹3,999 as total for 5 nights
    if (!currentPass) return 0;
    if (currentPass.isAllNights) return currentPass.price;
    // Base price scales with selected nights
    const perNight = currentPass.price / currentPass.nights;
    return Math.round(perNight * selectedNights.length);
  }, [currentPass, selectedNights]);

  const toggleNight = useCallback((day: number) => {
    haptics.tap();
    setSelectedNights((prev) => {
      if (prev.includes(day)) return prev.filter((d) => d !== day);
      return [...prev, day].sort((a, b) => a - b);
    });
  }, []);

  const handlePassSelect = useCallback((id: string) => {
    haptics.tap();
    setSelectedPass(id);
    const opt = PASS_OPTIONS.find((p) => p.id === id);
    if (opt?.isAllNights) {
      setSelectedNights(NIGHTS.map((n) => n.day));
    }
  }, []);

  const toggleAiRecommendation = useCallback((value: boolean) => {
    setAiRecommendation(value);
    if (value) {
      haptics.tap();
      setSelectedNights(AI_PICKS);
      setSelectedPass('3night');
    }
  }, []);

  const handleCreate = useCallback(() => {
    haptics.success();
    router.push({ pathname: '/event/checkout', params: { eventId } } as any);
  }, [router]);

  const handleBack = useCallback(() => {
    router.back();
  }, [router]);

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: rs.ms(260) + insets.bottom }]}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Top Bar ── */}
        <Animated.View entering={FadeInDown.duration(350)} style={styles.topBar}>
          <GlassBackButton onPress={handleBack} />
          <ReveliLogo size={rs.ms(32)} showGlow={false} />
        </Animated.View>

        {/* ── Hero Title ── */}
        <Animated.View entering={FadeInDown.delay(80).duration(400)} style={styles.heroSection}>
          <GradientText
            text="Build your Navratri pass"
            style={styles.heroTitle}
          />
          <Text style={styles.heroSubtitle}>
            More nights, more memories, more savings
          </Text>
        </Animated.View>

        {/* ── Event Card ── */}
        <Animated.View entering={FadeInDown.delay(150).duration(400)}>
          <GlassCard style={styles.eventCard} hasBorder={false}>
            <View style={styles.eventCardInner}>
              <Image
                source={{ uri: 'https://images.unsplash.com/photo-1533174072545-7a4b6ad7a6c3?w=200&h=200&fit=crop' }}
                style={styles.eventImage}
                accessibilityLabel="Neon Garba Nights event image"
              />
              <View style={styles.eventDetails}>
                <Text style={styles.eventTitle} numberOfLines={1}>
                  Neon Garba Nights 2025
                </Text>
                <View style={styles.eventMetaRow}>
                  <IconLocation size={rs.ms(13)} color={COLORS.textSecondary} />
                  <Text style={styles.eventMetaText} numberOfLines={1}>
                    GMCC Ground, Ahmedabad
                  </Text>
                </View>
                <View style={styles.eventMetaRow}>
                  <IconCalendar size={rs.ms(13)} color={COLORS.textSecondary} />
                  <Text style={styles.eventMetaText}>
                    22 Sep - 2 Oct 2025 {'·'} 7:00 PM onwards
                  </Text>
                </View>
              </View>
            </View>
          </GlassCard>
        </Animated.View>

        {/* ── Select Your Nights ── */}
        <Animated.View entering={FadeInDown.delay(220).duration(400)}>
          <View style={styles.sectionRow}>
            <Text style={styles.sectionTitle}>Select your nights</Text>
            <View style={styles.aiToggleRow}>
              <Text style={styles.aiToggleLabel}>AI Recommendation</Text>
              <Switch
                value={aiRecommendation}
                onValueChange={toggleAiRecommendation}
                trackColor={{ false: COLORS.stroke, true: COLORS.royalPurple }}
                thumbColor={aiRecommendation ? COLORS.neonPink : COLORS.mutedText}
                ios_backgroundColor={COLORS.stroke}
                accessibilityRole="switch"
                accessibilityLabel="Toggle AI night recommendations"
                accessibilityState={{ checked: aiRecommendation }}
              />
            </View>
          </View>
        </Animated.View>

        {/* ── Night Grid ── */}
        <Animated.View entering={FadeInDown.delay(280).duration(400)}>
          <View style={styles.nightGrid}>
            {NIGHTS.map((night, idx) => {
              const isSelected = selectedNights.includes(night.day);
              const isAi = aiRecommendation && night.isAiPick;
              return (
                <Pressable
                  key={night.day}
                  onPress={() => toggleNight(night.day)}
                  style={styles.nightCellOuter}
                  accessibilityRole="checkbox"
                  accessibilityLabel={`Night ${night.day}, ${night.dayName} ${night.date} ${night.month}${isAi ? ', AI recommended' : ''}${night.isWeekend ? ', weekend' : ''}`}
                  accessibilityState={{ checked: isSelected }}
                >
                  {isSelected ? (
                    <LinearGradient
                      colors={[...GRADIENTS.neonBorder]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={styles.nightCellBorder}
                    >
                      <View style={styles.nightCellSelected}>
                        <View style={styles.nightCheckRow}>
                          <IconCheck size={rs.ms(12)} color={COLORS.neonPink} />
                        </View>
                        <Text style={styles.nightLabel}>Night {night.day}</Text>
                        <Text style={styles.nightDayName}>{night.dayName}</Text>
                        <Text style={styles.nightDateText}>{night.date} {night.month}</Text>
                        {night.isWeekend && (
                          <View style={styles.weekendBadge}>
                            <Text style={styles.weekendBadgeText}>
                              {night.dayName === 'Sat' ? 'Sat' : 'Sun'}
                            </Text>
                          </View>
                        )}
                        {isAi && <View style={styles.aiDot} />}
                      </View>
                    </LinearGradient>
                  ) : (
                    <View style={styles.nightCellDefault}>
                      <Text style={[styles.nightLabel, { color: COLORS.textSecondary }]}>
                        Night {night.day}
                      </Text>
                      <Text style={[styles.nightDayName, { color: COLORS.mutedText }]}>
                        {night.dayName}
                      </Text>
                      <Text style={[styles.nightDateText, { color: COLORS.mutedText }]}>
                        {night.date} {night.month}
                      </Text>
                      {night.isWeekend && (
                        <View style={[styles.weekendBadge, { backgroundColor: `${COLORS.warning}22` }]}>
                          <Text style={[styles.weekendBadgeText, { color: COLORS.warning }]}>
                            {night.dayName === 'Sat' ? 'Sat' : 'Sun'}
                          </Text>
                        </View>
                      )}
                      {isAi && <View style={[styles.aiDot, { backgroundColor: COLORS.royalPurple }]} />}
                    </View>
                  )}
                </Pressable>
              );
            })}
          </View>
        </Animated.View>

        {/* ── AI Recommendation Note ── */}
        {aiRecommendation && (
          <Animated.View entering={FadeIn.delay(350).duration(400)}>
            <GlassCard style={styles.aiNote} hasBorder={false}>
              <LinearGradient
                colors={[`${COLORS.royalPurple}33`, `${COLORS.neonPink}11`]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.aiNoteGradient}
              >
                <Text style={styles.aiNoteIcon}>{'✨'}</Text>
                <Text style={styles.aiNoteText}>
                  AI picks Nights 1, 5, & 8 as most happening based on crowd & artist lineup.
                </Text>
              </LinearGradient>
            </GlassCard>
          </Animated.View>
        )}

        {/* ── Choose Your Pass ── */}
        <Animated.View entering={FadeInDown.delay(400).duration(400)}>
          <View style={styles.passSectionHeader}>
            <Text style={styles.sectionTitle}>Choose your pass</Text>
            <Pressable
              style={styles.compareLink}
              accessibilityRole="link"
              accessibilityLabel="Compare passes"
            >
              <Text style={styles.compareLinkText}>Compare passes</Text>
              <IconChevronRight size={rs.ms(14)} color={COLORS.neonPink} />
            </Pressable>
          </View>
        </Animated.View>

        {PASS_OPTIONS.map((opt, idx) => {
          const isActive = selectedPass === opt.id;
          return (
            <Animated.View
              key={opt.id}
              entering={FadeInDown.delay(460 + idx * 70).duration(400)}
            >
              <Pressable
                onPress={() => handlePassSelect(opt.id)}
                accessibilityRole="radio"
                accessibilityLabel={`${opt.name}, ${opt.tagline}, ${opt.price} rupees${opt.saveBadge ? `, ${opt.saveBadge}` : ''}`}
                accessibilityState={{ selected: isActive }}
              >
                <GlassCard
                  style={styles.passCard}
                  borderColors={isActive ? [...GRADIENTS.neonBorder] : [COLORS.stroke, COLORS.stroke]}
                >
                  <View style={styles.passRow}>
                    {/* Radio */}
                    <View style={[styles.radio, isActive && styles.radioActive]}>
                      {isActive && <View style={styles.radioDot} />}
                    </View>

                    {/* Info */}
                    <View style={styles.passInfo}>
                      <View style={styles.passNameRow}>
                        <Text style={styles.passName}>{opt.name}</Text>
                        {opt.isPremium && (
                          <Text style={styles.sparkle}>{'✨'}</Text>
                        )}
                      </View>
                      <Text style={styles.passTagline}>{opt.tagline}</Text>
                    </View>

                    {/* Price */}
                    <View style={styles.passPriceCol}>
                      <Text style={styles.passPrice}>
                        ₹{opt.price.toLocaleString('en-IN')}
                      </Text>
                      {opt.saveBadge && (
                        <View style={styles.saveBadge}>
                          <Text style={styles.saveBadgeText}>{opt.saveBadge}</Text>
                        </View>
                      )}
                    </View>
                  </View>
                </GlassCard>
              </Pressable>
            </Animated.View>
          );
        })}
      </ScrollView>

      {/* ── Sticky Bottom Bar ── */}
      <View style={[styles.stickyBottom, { paddingBottom: insets.bottom + SPACING.sm }]}>
        <LinearGradient
          colors={['transparent', COLORS.appBlack, COLORS.appBlack]}
          locations={[0, 0.3, 1]}
          style={styles.stickyFade}
          pointerEvents="none"
        />

        {/* Summary */}
        <GlassCard style={styles.summaryCard} hasBorder={false}>
          <View style={styles.summaryTop}>
            <View style={styles.summaryLeft}>
              <Text style={styles.summaryNightsCount}>
                {selectedNights.length} Nights Selected
              </Text>
              <Text style={styles.summaryNightsList} numberOfLines={1}>
                Nights: {selectedNights.join(', ')}
              </Text>
            </View>
            <View style={styles.summaryRight}>
              <View style={styles.savingsTag}>
                <Text style={styles.savingsText}>
                  You Save ₹{savings > 0 ? savings.toLocaleString('en-IN') : '0'}
                </Text>
              </View>
              <Text style={styles.summaryTotal}>
                Total ₹{currentPass?.price.toLocaleString('en-IN') ?? '0'}
              </Text>
            </View>
          </View>
        </GlassCard>

        {/* CTA */}
        <View style={styles.ctaWrap}>
          <GradientButton
            title="Create My Pass  →"
            onPress={handleCreate}
            size="lg"
            fullWidth
          />
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <IconLock size={rs.ms(13)} color={COLORS.mutedText} />
          <Text style={styles.footerText}>
            100% secure booking {'·'} No hidden charges
          </Text>
        </View>
      </View>
    </View>
  );
}

/* ─── STYLES ────────────────────────────────────────────────────────── */

const NIGHT_CELL_WIDTH = '18.5%' as unknown as number;

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.appBlack,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: SCREEN_PADDING,
  },

  /* Top Bar */
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: SPACING.md,
  },
  /* Hero */
  heroSection: {
    marginBottom: SPACING.xl,
  },
  heroTitle: {
    ...TYPOGRAPHY.sectionTitle,
    marginBottom: SPACING.xs,
  },
  heroSubtitle: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
  },

  /* Event Card */
  eventCard: {
    padding: SPACING.md,
    marginBottom: SPACING.xxl,
    backgroundColor: COLORS.glassCard,
    borderRadius: RADIUS.card,
  },
  eventCardInner: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  eventImage: {
    width: rs.ms(72),
    height: rs.ms(72),
    borderRadius: RADIUS.card - 10,
    backgroundColor: COLORS.deepSurface,
  },
  eventDetails: {
    flex: 1,
    marginLeft: SPACING.md,
  },
  eventTitle: {
    ...TYPOGRAPHY.body,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: rs.ms(4),
  },
  eventMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs.ms(5),
    marginTop: rs.ms(3),
  },
  eventMetaText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    flex: 1,
  },

  /* Section */
  sectionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.lg,
  },
  sectionTitle: {
    ...TYPOGRAPHY.title,
    color: COLORS.textPrimary,
  },
  aiToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  aiToggleLabel: {
    ...TYPOGRAPHY.caption,
    color: COLORS.royalPurple,
    fontWeight: '600',
  },

  /* Night Grid */
  nightGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
    marginBottom: SPACING.lg,
  },
  nightCellOuter: {
    width: NIGHT_CELL_WIDTH,
    minWidth: rs.ms(62),
    flexGrow: 1,
  },
  nightCellBorder: {
    borderRadius: RADIUS.card - 8,
    padding: rs.ms(1.5),
  },
  nightCellSelected: {
    backgroundColor: COLORS.deepSurface,
    borderRadius: RADIUS.card - 9,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.xs,
    alignItems: 'center',
    minHeight: rs.ms(90),
  },
  nightCellDefault: {
    backgroundColor: COLORS.glassCard,
    borderRadius: RADIUS.card - 8,
    borderWidth: 1,
    borderColor: COLORS.stroke,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.xs,
    alignItems: 'center',
    minHeight: rs.ms(90),
  },
  nightCheckRow: {
    position: 'absolute',
    top: rs.ms(4),
    right: rs.ms(4),
    width: rs.ms(18),
    height: rs.ms(18),
    borderRadius: rs.ms(9),
    backgroundColor: `${COLORS.neonPink}22`,
    justifyContent: 'center',
    alignItems: 'center',
  },
  nightLabel: {
    ...TYPOGRAPHY.caption,
    fontWeight: '700',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  nightDayName: {
    ...TYPOGRAPHY.label,
    color: COLORS.textSecondary,
    marginTop: rs.ms(2),
  },
  nightDateText: {
    ...TYPOGRAPHY.label,
    color: COLORS.mutedText,
    marginTop: rs.ms(1),
  },
  weekendBadge: {
    marginTop: rs.ms(4),
    paddingHorizontal: rs.ms(6),
    paddingVertical: rs.ms(1),
    borderRadius: rs.ms(6),
    backgroundColor: `${COLORS.neonPink}22`,
  },
  weekendBadgeText: {
    ...TYPOGRAPHY.label,
    fontSize: rs.fs(9),
    fontWeight: '700',
    color: COLORS.neonPink,
  },
  aiDot: {
    width: rs.ms(6),
    height: rs.ms(6),
    borderRadius: rs.ms(3),
    backgroundColor: COLORS.neonPink,
    marginTop: rs.ms(4),
  },

  /* AI Note */
  aiNote: {
    marginBottom: SPACING.xxl,
    overflow: 'hidden',
    borderRadius: RADIUS.card,
  },
  aiNoteGradient: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: SPACING.md,
    borderRadius: RADIUS.card - 1,
    gap: SPACING.sm,
  },
  aiNoteIcon: {
    fontSize: rs.fs(16),
    marginTop: rs.ms(1),
  },
  aiNoteText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    flex: 1,
    lineHeight: rs.fs(18),
  },

  /* Pass Section */
  passSectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.lg,
  },
  compareLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs.ms(2),
  },
  compareLinkText: {
    ...TYPOGRAPHY.caption,
    fontWeight: '600',
    color: COLORS.neonPink,
  },

  /* Pass Card */
  passCard: {
    padding: SPACING.lg,
    marginBottom: SPACING.md,
  },
  passRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  radio: {
    width: rs.ms(22),
    height: rs.ms(22),
    borderRadius: rs.ms(11),
    borderWidth: 2,
    borderColor: COLORS.stroke,
    justifyContent: 'center',
    alignItems: 'center',
  },
  radioActive: {
    borderColor: COLORS.neonPink,
  },
  radioDot: {
    width: rs.ms(10),
    height: rs.ms(10),
    borderRadius: rs.ms(5),
    backgroundColor: COLORS.neonPink,
  },
  passInfo: {
    flex: 1,
    marginLeft: SPACING.md,
  },
  passNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs.ms(4),
  },
  passName: {
    ...TYPOGRAPHY.body,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  sparkle: {
    fontSize: rs.fs(14),
  },
  passTagline: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    marginTop: rs.ms(2),
  },
  passPriceCol: {
    alignItems: 'flex-end',
    marginLeft: SPACING.sm,
  },
  passPrice: {
    ...TYPOGRAPHY.body,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  saveBadge: {
    marginTop: rs.ms(4),
    backgroundColor: `${COLORS.success}1A`,
    paddingHorizontal: SPACING.sm,
    paddingVertical: rs.ms(2),
    borderRadius: RADIUS.chip,
  },
  saveBadgeText: {
    ...TYPOGRAPHY.label,
    fontWeight: '700',
    color: COLORS.success,
  },

  /* Sticky Bottom */
  stickyBottom: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: SCREEN_PADDING,
  },
  stickyFade: {
    position: 'absolute',
    top: rs.ms(-50),
    left: 0,
    right: 0,
    height: rs.ms(50),
  },
  summaryCard: {
    padding: SPACING.lg,
    backgroundColor: COLORS.glassCard,
    borderRadius: RADIUS.card,
  },
  summaryTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  summaryLeft: {
    flex: 1,
  },
  summaryNightsCount: {
    ...TYPOGRAPHY.bodySmall,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  summaryNightsList: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    marginTop: rs.ms(2),
  },
  summaryRight: {
    alignItems: 'flex-end',
  },
  savingsTag: {
    backgroundColor: `${COLORS.success}1A`,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.chip,
    marginBottom: rs.ms(4),
  },
  savingsText: {
    ...TYPOGRAPHY.caption,
    fontWeight: '600',
    color: COLORS.success,
  },
  summaryTotal: {
    ...TYPOGRAPHY.title,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },

  /* CTA */
  ctaWrap: {
    marginTop: SPACING.md,
  },

  /* Footer */
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: SPACING.sm,
    marginTop: SPACING.md,
  },
  footerText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.mutedText,
  },
});
