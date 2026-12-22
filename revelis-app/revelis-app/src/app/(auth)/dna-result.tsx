import React, { useEffect } from 'react';
import { View, StyleSheet, ScrollView } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  Easing,
  withDelay,
} from 'react-native-reanimated';
import * as haptics from '@/lib/haptics';
import { SafeAreaWrapper, GradientButton, GradientText, GlassCard } from '@/components/ui';
import { ReveliLogo, IconLock } from '@/components/icons';
import { COLORS, GRADIENTS, TYPOGRAPHY, SPACING, RADIUS, EFFECTS } from '@/constants/theme';
import { SCREEN_PADDING } from '@/constants/layout';
import * as rs from '@/lib/responsive';

const DNA_TAGS = [
  'Loves music',
  'Premium garba nights',
  'Comedy shows',
  'Weekend plans',
  'Small groups',
] as const;

export default function DNAResultScreen() {
  const ringRotation = useSharedValue(0);
  const contentOpacity = useSharedValue(0);
  const badgeScale = useSharedValue(0);

  useEffect(() => {
    haptics.success();

    ringRotation.value = withRepeat(
      withTiming(360, { duration: 12000, easing: Easing.linear }),
      -1,
      false,
    );

    contentOpacity.value = withDelay(
      400,
      withTiming(1, { duration: 600 }),
    );

    badgeScale.value = withDelay(
      700,
      withTiming(1, { duration: 400, easing: Easing.out(Easing.back(1.4)) }),
    );
  }, []);

  const ringStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${ringRotation.value}deg` }],
  }));

  const contentStyle = useAnimatedStyle(() => ({
    opacity: contentOpacity.value,
  }));

  const badgeStyle = useAnimatedStyle(() => ({
    transform: [{ scale: badgeScale.value }],
    opacity: badgeScale.value,
  }));

  return (
    <SafeAreaWrapper edges={['top', 'bottom']}>
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        {/* Logo */}
        <View style={styles.logoRow}>
          <ReveliLogo size={rs.ms(42)} />
        </View>

        {/* Heading */}
        <View style={styles.headingBlock}>
          <Text style={styles.headingText} accessibilityRole="header">Your </Text>
          <GradientText text="Event DNA" style={styles.headingGradient} />
          <Text style={styles.headingText}> is ready.</Text>
        </View>
        <Text style={styles.sub}>
          We've crafted your vibe. Let's find your crowd.
        </Text>

        {/* DNA Ring */}
        <View style={styles.ringCenter}>
          <Animated.View style={[styles.ringOuter, ringStyle]}>
            <LinearGradient
              colors={[...GRADIENTS.neonBorder]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.ringGradient}
            >
              <View style={styles.ringInner} />
            </LinearGradient>
          </Animated.View>

          {/* Badge overlay */}
          <Animated.View style={[styles.badgeWrap, badgeStyle]}>
            <LinearGradient
              colors={[...GRADIENTS.primaryCta]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.badge}
            >
              <Text style={styles.badgeText}>95% Match</Text>
            </LinearGradient>
          </Animated.View>
        </View>

        {/* Result card */}
        <Animated.View style={contentStyle}>
          <GlassCard hasBorder={false} style={styles.resultCard}>
            <Text style={styles.resultLabel}>YOUR DNA TYPE</Text>
            <Text style={styles.resultType}>Social Explorer</Text>
            <Text style={styles.resultDesc}>
              You love vibing with people, exploring trendy events and making real connections.
            </Text>

            <Text style={[styles.resultLabel, styles.matchLabel]}>
              YOU MATCH MOST WITH
            </Text>
            <View style={styles.tagsRow}>
              {DNA_TAGS.map((tag) => (
                <View key={tag} style={styles.tag}>
                  <Text style={styles.tagText}>{tag}</Text>
                </View>
              ))}
            </View>
          </GlassCard>
        </Animated.View>

        {/* CTAs */}
        <View style={styles.ctaBlock}>
          <GradientButton
            title="Find My Events"
            onPress={() => {
              router.replace('/(tabs)/home');
            }}
            size="lg"
            fullWidth
          />

          <View style={styles.editWrap}>
            <GradientButton
              title="Edit Interests"
              onPress={() => router.back()}
              size="md"
              fullWidth
              variant="outline"
            />
          </View>
        </View>

        {/* Privacy */}
        <View style={styles.privacyRow}>
          <IconLock size={rs.ms(14)} color={COLORS.mutedText} />
          <Text style={styles.privacyText}>
            Your data is private and secure. We never share your info.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaWrapper>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: {
    paddingHorizontal: SCREEN_PADDING,
    paddingBottom: rs.ms(40),
  },
  logoRow: {
    alignItems: 'center',
    marginTop: SPACING.xxl,
  },
  headingBlock: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: SPACING.xxl,
    justifyContent: 'center',
  },
  headingText: {
    ...TYPOGRAPHY.sectionTitle,
    color: COLORS.textPrimary,
  },
  headingGradient: {
    ...TYPOGRAPHY.sectionTitle,
  },
  sub: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: SPACING.sm,
  },
  ringCenter: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: SPACING.xxxl,
    marginBottom: SPACING.xxl,
    height: rs.ms(200),
  },
  ringOuter: {
    width: rs.ms(180),
    height: rs.ms(180),
  },
  ringGradient: {
    flex: 1,
    borderRadius: rs.ms(90),
    padding: rs.ms(4),
  },
  ringInner: {
    flex: 1,
    borderRadius: rs.ms(86),
    backgroundColor: COLORS.appBlack,
  },
  badgeWrap: {
    position: 'absolute',
    bottom: 0,
  },
  badge: {
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.full,
  },
  badgeText: {
    ...TYPOGRAPHY.bodySmall,
    fontWeight: '700',
    color: COLORS.white,
  },
  resultCard: {
    padding: SPACING.xl,
    backgroundColor: EFFECTS.glassFill,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    borderColor: COLORS.stroke,
  },
  resultLabel: {
    ...TYPOGRAPHY.label,
    color: COLORS.mutedText,
    textTransform: 'uppercase',
    letterSpacing: 1.2,
  },
  resultType: {
    ...TYPOGRAPHY.title,
    color: COLORS.textPrimary,
    fontWeight: '700',
    marginTop: SPACING.xs,
  },
  resultDesc: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
    marginTop: SPACING.sm,
    lineHeight: rs.fs(22),
  },
  matchLabel: {
    marginTop: SPACING.xl,
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
    marginTop: SPACING.md,
  },
  tag: {
    backgroundColor: 'rgba(255,62,158,0.1)',
    borderRadius: RADIUS.chip,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs + 2,
    borderWidth: 1,
    borderColor: 'rgba(255,62,158,0.2)',
  },
  tagText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.neonPink,
    fontWeight: '500',
  },
  ctaBlock: {
    marginTop: SPACING.xxl,
  },
  editWrap: {
    marginTop: SPACING.md,
  },
  privacyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.xs,
    marginTop: SPACING.xl,
  },
  privacyText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.mutedText,
  },
});
