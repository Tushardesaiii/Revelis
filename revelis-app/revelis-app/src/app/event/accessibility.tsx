import React, { useState, useCallback } from 'react';
import { View, ScrollView, Pressable, Image, StyleSheet } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInDown } from 'react-native-reanimated';
import * as haptics from '@/lib/haptics';
import { COLORS, GRADIENTS, TYPOGRAPHY, SPACING, RADIUS, EFFECTS } from '@/constants/theme';
import { SCREEN_PADDING, CONTENT_WIDTH } from '@/constants/layout';
import {
  GlassCard,
  GradientButton,
  GradientText,
  MatchBadge,
  GlassBackButton,
} from '@/components/ui';
import {
  ReveliLogo,
  IconCheck,
  IconLocation,
  IconCalendar,
  IconSafety,
  IconLock,
  IconChevronRight,
} from '@/components/icons';
import { useEvent } from '@/features/events';
import * as rs from '@/lib/responsive';

/* ─── Data ─────────────────────────────────────────────────────────────────── */

interface AccessibilityOption {
  id: string;
  name: string;
  description: string;
  emoji: string;
}

const ACCESSIBILITY_OPTIONS: AccessibilityOption[] = [
  {
    id: 'wheelchair',
    name: 'Wheelchair entry',
    description: 'Ramp access & dedicated support',
    emoji: '♿',
  },
  {
    id: 'seating',
    name: 'Accessible seating',
    description: 'Designated comfortable seating area',
    emoji: '💺',
  },
  {
    id: 'companion',
    name: 'Companion pass',
    description: 'One companion pass included',
    emoji: '👥',
  },
  {
    id: 'parking',
    name: 'Close parking',
    description: 'Parking spot near venue entry',
    emoji: '🅿️',
  },
  {
    id: 'lift',
    name: 'Lift access',
    description: 'Lift access to all areas',
    emoji: '🛗',
  },
  {
    id: 'medical',
    name: 'Medical support',
    description: 'On-site medical assistance',
    emoji: '🏥',
  },
];

const ARRIVAL_TIMES = ['5:00 PM', '6:00 PM', '7:00 PM', '9:00 PM'];

/* ─── Screen ───────────────────────────────────────────────────────────────── */

export default function EventAccessibilityScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { eventId } = useLocalSearchParams<{ eventId?: string }>();
  const { data: event } = useEvent(eventId);

  const [selectedOptions, setSelectedOptions] = useState<string[]>([]);
  const [needAssistance, setNeedAssistance] = useState(false);
  const [selectedTime, setSelectedTime] = useState('6:00 PM');
  const [selectedGate, setSelectedGate] = useState('Gate 3');

  const toggleOption = useCallback((id: string) => {
    haptics.tap();
    setSelectedOptions((prev) =>
      prev.includes(id) ? prev.filter((o) => o !== id) : [...prev, id],
    );
  }, []);

  const handleSave = () => {
    haptics.success();
    router.back();
  };

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  return (
    <View
      style={[styles.screen, { paddingTop: insets.top }]}
      accessibilityRole="none"
    >
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: insets.bottom + 40 },
        ]}
        showsVerticalScrollIndicator={false}
        accessibilityRole="adjustable"
        accessibilityLabel="Accessibility support preferences"
      >
        {/* ─── Header ──────────────────────────────────────────────────────── */}
        <Animated.View entering={FadeInDown.duration(400)}>
          <View
            style={styles.headerRow}
            accessibilityRole="header"
          >
            <GlassBackButton onPress={() => router.back()} />
            <View style={styles.headerCenter}>
              <ReveliLogo size={rs.ms(36)} />
            </View>
            <Pressable
              style={styles.heartBtn}
              accessibilityRole="button"
              accessibilityLabel="Save to favourites"
              hitSlop={{ top: rs.ms(10), bottom: rs.ms(10), left: rs.ms(10), right: rs.ms(10) }}
            >
              <Text style={styles.heartEmoji}>{'♡'}</Text>
            </Pressable>
          </View>

          <GradientText
            text="Accessibility support"
            style={styles.heroTitle}
          />
          <Text
            style={styles.heroSub}
            accessibilityRole="text"
          >
            We're here to make your experience seamless
          </Text>
        </Animated.View>

        {/* ─── Event Card ──────────────────────────────────────────────────── */}
        <Animated.View entering={FadeInDown.delay(100).duration(400)}>
          <GlassCard style={styles.eventCard}>
            <View style={styles.eventRow}>
              {event?.images?.[0] ? (
                <Image
                  source={{ uri: event.images[0] }}
                  style={styles.eventImage}
                  accessibilityIgnoresInvertColors
                  accessibilityLabel={`${event.title} event image`}
                />
              ) : (
                <View style={styles.eventImage} />
              )}
              <View style={styles.eventInfo}>
                <Text
                  style={styles.eventTitle}
                  numberOfLines={1}
                  accessibilityRole="text"
                >
                  {event?.title ?? 'This event'}
                </Text>
                <View style={styles.eventMeta}>
                  <IconLocation size={rs.ms(12)} color={COLORS.textSecondary} />
                  <Text
                    style={styles.eventMetaText}
                    numberOfLines={1}
                    accessibilityRole="text"
                  >
                    {event?.venue?.name ?? ''}
                  </Text>
                </View>
                <View style={styles.eventMeta}>
                  <IconCalendar size={rs.ms(12)} color={COLORS.textSecondary} />
                  <Text
                    style={styles.eventMetaText}
                    accessibilityRole="text"
                  >
                    {event?.startDate ? formatDate(event.startDate) : ''}
                  </Text>
                </View>
              </View>
              {event && <MatchBadge score={event.matchScore} size="sm" />}
            </View>
          </GlassCard>
        </Animated.View>

        {/* ─── Accessibility Options Grid ──────────────────────────────────── */}
        <Text
          style={styles.sectionTitle}
          accessibilityRole="header"
        >
          Select accessibility support
        </Text>

        <View
          style={styles.optionsGrid}
          accessibilityRole="none"
          accessibilityLabel="Accessibility support options"
        >
          {ACCESSIBILITY_OPTIONS.map((option, idx) => {
            const isSelected = selectedOptions.includes(option.id);
            return (
              <Animated.View
                key={option.id}
                entering={FadeInDown.delay(200 + idx * 60).duration(400)}
                style={styles.optionWrap}
              >
                <Pressable
                  onPress={() => toggleOption(option.id)}
                  accessibilityRole="checkbox"
                  accessibilityLabel={`${option.name}, ${option.description}`}
                  accessibilityState={{ checked: isSelected }}
                >
                  <GlassCard
                    style={styles.optionCard}
                    borderColors={
                      isSelected
                        ? [...GRADIENTS.neonBorder]
                        : [COLORS.stroke, COLORS.stroke]
                    }
                  >
                    <View style={styles.optionHeader}>
                      <View
                        style={[
                          styles.optionIcon,
                          isSelected && styles.optionIconActive,
                        ]}
                        accessibilityElementsHidden
                      >
                        <Text style={styles.optionEmoji}>{option.emoji}</Text>
                      </View>
                      <View
                        style={[
                          styles.checkbox,
                          isSelected && styles.checkboxActive,
                        ]}
                        accessibilityElementsHidden
                      >
                        {isSelected && (
                          <IconCheck size={rs.ms(14)} color={COLORS.white} />
                        )}
                      </View>
                    </View>
                    <Text
                      style={styles.optionName}
                      accessibilityRole="text"
                    >
                      {option.name}
                    </Text>
                    <Text
                      style={styles.optionDesc}
                      accessibilityRole="text"
                    >
                      {option.description}
                    </Text>
                  </GlassCard>
                </Pressable>
              </Animated.View>
            );
          })}
        </View>

        {/* ─── Venue Assistance Toggle ─────────────────────────────────────── */}
        <Animated.View entering={FadeInDown.delay(580).duration(400)}>
          <GlassCard
            style={styles.assistCard}
            borderColors={
              needAssistance
                ? [...GRADIENTS.neonBorder]
                : [COLORS.stroke, COLORS.stroke]
            }
          >
            <View style={styles.assistRow}>
              <View style={styles.assistTextWrap}>
                <Text
                  style={styles.assistTitle}
                  accessibilityRole="text"
                >
                  I need assistance at venue
                </Text>
                <Text
                  style={styles.assistSub}
                  accessibilityRole="text"
                >
                  Our team will be there to help you
                </Text>
              </View>
              <Pressable
                onPress={() => {
                  haptics.tap();
                  setNeedAssistance(!needAssistance);
                }}
                style={[styles.toggle, needAssistance && styles.toggleActive]}
                accessibilityRole="switch"
                accessibilityLabel="I need assistance at venue"
                accessibilityState={{ checked: needAssistance }}
                accessibilityHint="Toggle to request on-site assistance"
              >
                <View
                  style={[
                    styles.toggleThumb,
                    needAssistance && styles.toggleThumbActive,
                  ]}
                />
              </Pressable>
            </View>
          </GlassCard>
        </Animated.View>

        {/* ─── Preferred Arrival Time ──────────────────────────────────────── */}
        <Text
          style={styles.sectionTitle}
          accessibilityRole="header"
        >
          Preferred arrival time
        </Text>
        <Animated.View entering={FadeInDown.delay(650).duration(400)}>
          <View
            style={styles.chipRow}
            accessibilityRole="radiogroup"
            accessibilityLabel="Preferred arrival time"
          >
            {ARRIVAL_TIMES.map((time) => {
              const isActive = selectedTime === time;
              return (
                <Pressable
                  key={time}
                  onPress={() => {
                    haptics.tap();
                    setSelectedTime(time);
                  }}
                  style={[styles.chip, isActive && styles.chipActive]}
                  accessibilityRole="radio"
                  accessibilityLabel={`Arrival time ${time}`}
                  accessibilityState={{ selected: isActive }}
                >
                  <Text
                    style={[
                      styles.chipText,
                      isActive && styles.chipTextActive,
                    ]}
                  >
                    {time}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Animated.View>

        {/* ─── Preferred Entry Gate ────────────────────────────────────────── */}
        <Text
          style={styles.sectionTitle}
          accessibilityRole="header"
        >
          Preferred entry gate
        </Text>
        <Text
          style={styles.sectionSub}
          accessibilityRole="text"
        >
          We will ensure accessible entry at the selected gate
        </Text>

        <Animated.View entering={FadeInDown.delay(720).duration(400)}>
          <Pressable
            style={styles.gateSelector}
            accessibilityRole="button"
            accessibilityLabel={`Preferred entry gate, currently ${selectedGate}`}
            accessibilityHint="Tap to change entry gate"
          >
            <Text
              style={styles.gateSelectorText}
              accessibilityRole="text"
            >
              {selectedGate}
            </Text>
            <IconChevronRight size={rs.ms(18)} color={COLORS.textSecondary} />
          </Pressable>
        </Animated.View>

        {/* ─── Info Card ───────────────────────────────────────────────────── */}
        <Animated.View entering={FadeInDown.delay(780).duration(400)}>
          <GlassCard style={styles.infoCard} hasBorder={false}>
            <View style={styles.infoRow}>
              <View style={styles.infoIconWrap}>
                <IconLock size={rs.ms(18)} color={COLORS.neonPink} />
              </View>
              <Text
                style={styles.infoText}
                accessibilityRole="text"
              >
                Our accessibility team is available throughout the event. You
                can reach them anytime on help desk.
              </Text>
            </View>
          </GlassCard>
        </Animated.View>

        {/* ─── Save Button ─────────────────────────────────────────────────── */}
        <Animated.View entering={FadeInDown.delay(840).duration(400)}>
          <View style={styles.ctaWrap}>
            <GradientButton
              title="Save Accessibility Preference"
              onPress={handleSave}
              size="lg"
              fullWidth
              icon={<IconChevronRight size={rs.ms(20)} color={COLORS.white} />}
            />
          </View>
        </Animated.View>

        {/* ─── Footer ──────────────────────────────────────────────────────── */}
        <View
          style={styles.footer}
          accessibilityRole="text"
        >
          <IconLock size={rs.ms(14)} color={COLORS.mutedText} />
          <Text style={styles.footerText}>
            Your preferences are safe and will be shared only with event staff.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

/* ─── Styles ───────────────────────────────────────────────────────────────── */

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

  /* Header */
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
  },
  heartBtn: {
    width: rs.ms(40),
    height: rs.ms(40),
    borderRadius: rs.ms(12),
    backgroundColor: EFFECTS.glassFill,
    borderWidth: 1,
    borderColor: COLORS.stroke,
    justifyContent: 'center',
    alignItems: 'center',
  },
  heartEmoji: {
    fontSize: rs.fs(20),
    color: COLORS.textPrimary,
  },
  heroTitle: {
    ...TYPOGRAPHY.sectionTitle,
  },
  heroSub: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
    marginTop: SPACING.xs,
    marginBottom: SPACING.xl,
  },

  /* Event Card */
  eventCard: {
    padding: SPACING.md,
    marginBottom: SPACING.xl,
  },
  eventRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  eventImage: {
    width: rs.ms(56),
    height: rs.ms(56),
    borderRadius: RADIUS.card - 12,
    backgroundColor: COLORS.deepSurface,
  },
  eventInfo: {
    flex: 1,
    marginLeft: SPACING.md,
    marginRight: SPACING.sm,
  },
  eventTitle: {
    ...TYPOGRAPHY.body,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  eventMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs.ms(4),
    marginTop: rs.ms(3),
  },
  eventMetaText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
  },

  /* Section */
  sectionTitle: {
    ...TYPOGRAPHY.title,
    color: COLORS.textPrimary,
    marginBottom: SPACING.lg,
    marginTop: SPACING.sm,
  },
  sectionSub: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    marginTop: -SPACING.md,
    marginBottom: SPACING.lg,
  },

  /* Options Grid */
  optionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.md,
    marginBottom: SPACING.xl,
  },
  optionWrap: {
    width: (CONTENT_WIDTH - SPACING.md) / 2,
  },
  optionCard: {
    padding: SPACING.lg,
  },
  optionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: SPACING.md,
  },
  optionIcon: {
    width: rs.ms(40),
    height: rs.ms(40),
    borderRadius: rs.ms(12),
    backgroundColor: '#0D0D0F',
    justifyContent: 'center',
    alignItems: 'center',
  },
  optionIconActive: {
    backgroundColor: `${COLORS.neonPink}1A`,
  },
  optionEmoji: {
    fontSize: rs.fs(20),
  },
  checkbox: {
    width: rs.ms(22),
    height: rs.ms(22),
    borderRadius: rs.ms(6),
    borderWidth: 2,
    borderColor: COLORS.stroke,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxActive: {
    backgroundColor: COLORS.neonPink,
    borderColor: COLORS.neonPink,
  },
  optionName: {
    ...TYPOGRAPHY.bodySmall,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  optionDesc: {
    ...TYPOGRAPHY.label,
    color: COLORS.textSecondary,
    marginTop: rs.ms(4),
    lineHeight: rs.fs(16),
  },

  /* Assistance Toggle */
  assistCard: {
    padding: SPACING.lg,
    marginBottom: SPACING.xl,
  },
  assistRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  assistTextWrap: {
    flex: 1,
    marginRight: SPACING.md,
  },
  assistTitle: {
    ...TYPOGRAPHY.body,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  assistSub: {
    ...TYPOGRAPHY.caption,
    color: COLORS.neonPink,
    marginTop: rs.ms(2),
  },
  toggle: {
    width: rs.ms(48),
    height: rs.ms(28),
    borderRadius: rs.ms(14),
    backgroundColor: COLORS.stroke,
    justifyContent: 'center',
    paddingHorizontal: rs.ms(2),
  },
  toggleActive: {
    backgroundColor: COLORS.neonPink,
  },
  toggleThumb: {
    width: rs.ms(24),
    height: rs.ms(24),
    borderRadius: rs.ms(12),
    backgroundColor: COLORS.white,
  },
  toggleThumbActive: {
    alignSelf: 'flex-end',
  },

  /* Time / Gate Chips */
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
    marginBottom: SPACING.xl,
  },
  chip: {
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderRadius: RADIUS.chip,
    backgroundColor: '#0D0D0F',
    borderWidth: 1,
    borderColor: COLORS.stroke,
  },
  chipActive: {
    borderColor: COLORS.neonPink,
    backgroundColor: `${COLORS.neonPink}1A`,
  },
  chipText: {
    ...TYPOGRAPHY.bodySmall,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  chipTextActive: {
    color: COLORS.neonPink,
  },

  /* Gate Selector */
  gateSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#0D0D0F',
    borderWidth: 1,
    borderColor: COLORS.stroke,
    borderRadius: RADIUS.card,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.lg,
    marginBottom: SPACING.xl,
  },
  gateSelectorText: {
    ...TYPOGRAPHY.body,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },

  /* Info Card */
  infoCard: {
    padding: SPACING.lg,
    backgroundColor: COLORS.glassCard,
    borderRadius: RADIUS.card,
    marginBottom: SPACING.xl,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.md,
  },
  infoIconWrap: {
    width: rs.ms(36),
    height: rs.ms(36),
    borderRadius: rs.ms(18),
    backgroundColor: `${COLORS.neonPink}1A`,
    justifyContent: 'center',
    alignItems: 'center',
  },
  infoText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    lineHeight: rs.fs(20),
    flex: 1,
  },

  /* CTA */
  ctaWrap: {
    marginBottom: SPACING.lg,
  },

  /* Footer */
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: SPACING.sm,
    marginBottom: SPACING.lg,
  },
  footerText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.mutedText,
    textAlign: 'center',
    flex: 1,
  },
});
