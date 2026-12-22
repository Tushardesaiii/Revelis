import React, { useEffect, useRef, useState } from 'react';
import { View, ScrollView, Pressable, StyleSheet, Alert, Linking, Image, Dimensions } from 'react-native';
import { Text } from '@/components/ui/AppText';
import Animated, {
  FadeInDown,
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withSequence,
  Easing,
} from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as haptics from '@/lib/haptics';
import { COLORS, TYPOGRAPHY, FONTS, SPACING, RADIUS } from '@/constants/theme';
import { SCREEN_PADDING } from '@/constants/layout';
import { ScreenHeader } from '@/components/ui';
import {
  MapPin,
  Plus,
  AlertTriangle,
  Siren,
  Shield,
  Ambulance,
  Flame,
  HeartHandshake,
  Home,
  Baby,
  CloudLightning,
} from 'lucide-react-native';
import { safetyService } from '@/services';
import { useAuthStore } from '@/stores/auth.store';
import * as rs from '@/lib/responsive';

// Same accent gradient as the "Book Now" CTA
const STORY_GRADIENT = ['#FF4FA3', '#A35CFF', '#4B54FF'] as const;

// Emergency helplines: 3 tiles per row.
const HELP_COLS = 3;
const HELP_GAP = 10;
const HELP_TILE_W =
  (Dimensions.get('window').width - SCREEN_PADDING * 2 - HELP_GAP * (HELP_COLS - 1)) /
  HELP_COLS;

// "Call Event Helpdesk" is intentionally absent: there is no per-event helpdesk
// number in the data model yet, and the placeholder it used to dial
// (1800-123-4567) is not a real line. Restore it once events carry a real
// support number.
const QUICK_ACTIONS = [
  { id: 'location', title: 'Share Live Location', Icon: MapPin },
  { id: 'medical', title: 'Find Medical Desk', Icon: Plus },
  { id: 'report', title: 'Report Issue', Icon: AlertTriangle },
] as const;

// Major Indian government emergency helplines.
const HELPLINES = [
  { label: 'Emergency (All-in-one)', number: '112', Icon: Siren },
  { label: 'Police', number: '100', Icon: Shield },
  { label: 'Ambulance', number: '102', Icon: Ambulance },
  { label: 'Fire', number: '101', Icon: Flame },
  { label: 'Women Helpline', number: '1091', Icon: HeartHandshake },
  { label: 'Domestic Abuse', number: '181', Icon: Home },
  { label: 'Child Helpline', number: '1098', Icon: Baby },
  { label: 'Disaster Management', number: '108', Icon: CloudLightning },
];

export default function SafetyCenterScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuthStore();
  const [sosActive, setSOSActive] = useState(false);
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Gentle "breathing" pulse so the rings feel alive, plus a tiny shake for a
  // subtle vibration. Kept small so it reads as "a little bit".
  const breathe = useSharedValue(0);
  const shake = useSharedValue(0);

  useEffect(() => {
    breathe.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.ease) }),
        withTiming(0, { duration: 1100, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      false,
    );
    shake.value = withRepeat(
      withSequence(
        withTiming(-1.5, { duration: 90 }),
        withTiming(1.5, { duration: 90 }),
      ),
      -1,
      true,
    );
  }, []);

  useEffect(() => () => {
    if (holdTimer.current) clearTimeout(holdTimer.current);
  }, []);

  const sosStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: shake.value },
      { scale: 1 + breathe.value * 0.04 },
    ],
  }));

  const dial = (number: string) => {
    haptics.tap();
    Linking.openURL(`tel:${number.replace(/\s/g, '')}`).catch(() => {
      Alert.alert('Unable to call', `Please dial ${number} manually.`);
    });
  };

  const handleSOSPressIn = () => {
    haptics.tap();
    holdTimer.current = setTimeout(async () => {
      setSOSActive(true);
      haptics.warning();
      if (user) {
        try {
          await safetyService.triggerSOS(user.id, 'e1', 'general');
        } catch {
          Alert.alert('SOS Failed', 'Could not send alert. Please call emergency services directly.');
          setSOSActive(false);
          return;
        }
      }
      Alert.alert('SOS Sent', 'Alerting event security.');
    }, 3000);
  };

  const handleSOSPressOut = () => {
    if (holdTimer.current) {
      clearTimeout(holdTimer.current);
      holdTimer.current = null;
    }
  };

  const handleQuickAction = (id: string) => {
    haptics.tap();
    if (id === 'location') router.push('/safety/live-map');
    else if (id === 'medical') router.push('/safety/live-map');
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <ScreenHeader title="Safety Center" onBack={() => router.back()} />

      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 40 }]}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        <Text style={styles.subtitle}>Stay aware. Stay safe. We're here for you.</Text>

        {/* SOS Button — glossy red with glowing rings (vibrating subtly) */}
        <Animated.View entering={FadeInDown.delay(100).duration(500)} style={styles.sosContainer}>
          <Pressable
            onPressIn={handleSOSPressIn}
            onPressOut={handleSOSPressOut}
            accessibilityRole="button"
            accessibilityLabel="Emergency SOS"
            accessibilityHint="Hold for 3 seconds to alert your selected recipients"
          >
            <Animated.Image
              source={require('../../../assets/sos-img.png')}
              style={[styles.sosImage, sosStyle, sosActive && styles.sosImageActive]}
              resizeMode="contain"
            />
          </Pressable>
          <Text style={styles.sosHint}>
            {sosActive
              ? 'Alert sent to event security.'
              : 'Hold for 3 seconds to alert\nevent security.'}
          </Text>
        </Animated.View>

        {/* Quick Actions */}
        <Text style={styles.sectionTitle}>Quick actions</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          bounces={false}
          contentContainerStyle={styles.actionScroll}
        >
          {QUICK_ACTIONS.map((action, index) => (
            <Animated.View key={action.id} entering={FadeInDown.delay(200 + index * 50).duration(350)}>
              <Pressable
                style={[styles.card, styles.actionCard]}
                onPress={() => handleQuickAction(action.id)}
                accessibilityRole="button"
                accessibilityLabel={action.title}
              >
                <View style={styles.actionIconWrap}>
                  <action.Icon size={rs.ms(22)} color={COLORS.white} strokeWidth={2} />
                </View>
                <Text style={styles.actionTitle} numberOfLines={2}>{action.title}</Text>
              </Pressable>
            </Animated.View>
          ))}
        </ScrollView>

        {/* Emergency Helplines (Govt numbers) — 3-up grid */}
        <Text style={[styles.sectionTitle, { marginTop: SPACING.xl }]}>Emergency Helplines</Text>
        <View style={styles.helplineGrid}>
          {HELPLINES.map((line, idx) => (
            <Animated.View
              key={line.number}
              entering={FadeInDown.delay(idx * 30).duration(300)}
              style={styles.helplineTileWrap}
            >
              <Pressable
                style={[styles.card, styles.helplineTile]}
                onPress={() => dial(line.number)}
                accessibilityRole="button"
                accessibilityLabel={`Call ${line.label} ${line.number}`}
              >
                <View style={styles.helplineIcon}>
                  <line.Icon size={rs.ms(18)} color={COLORS.textPrimary} strokeWidth={2} />
                </View>
                <Text style={styles.helplineNumber}>{line.number}</Text>
                <Text style={styles.helplineTileLabel} numberOfLines={2}>
                  {line.label}
                </Text>
              </Pressable>
            </Animated.View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.appBlack,
  },
  scrollContent: {
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: SPACING.sm,
  },
  subtitle: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: SPACING.lg,
  },

  // Section title (matches Select Pass)
  sectionTitle: {
    fontFamily: FONTS.semiBold,
    fontSize: rs.fs(20),
    color: COLORS.textPrimary,
    marginBottom: SPACING.lg,
    marginTop: SPACING.sm,
  },

  // Flat hairline card (matches Select Pass / checkout)
  card: {
    backgroundColor: COLORS.glassCard,
    borderWidth: 1,
    borderColor: COLORS.stroke,
    borderRadius: RADIUS.card,
    marginBottom: SPACING.md,
  },

  // SOS
  sosContainer: {
    alignItems: 'center',
    marginBottom: SPACING.lg,
    paddingTop: SPACING.sm,
  },
  sosImage: {
    width: rs.ms(260),
    height: rs.ms(260),
  },
  sosImageActive: {
    opacity: 0.85,
  },
  sosHint: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    marginTop: SPACING.md,
    textAlign: 'center',
  },

  // Quick actions
  actionScroll: {
    gap: SPACING.md,
    paddingBottom: SPACING.sm,
  },
  actionCard: {
    width: rs.ms(112),
    height: rs.ms(124),
    padding: SPACING.lg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  actionIconWrap: {
    width: rs.ms(44),
    height: rs.ms(44),
    borderRadius: rs.ms(22),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  actionTitle: {
    ...TYPOGRAPHY.caption,
    fontWeight: '600',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },

  // Helplines — 3-up grid of compact tiles
  helplineGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: HELP_GAP,
  },
  helplineTileWrap: {
    width: HELP_TILE_W,
  },
  helplineTile: {
    width: '100%',
    height: rs.ms(104),
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.sm,
    gap: rs.ms(4),
    marginBottom: 0,
  },
  helplineIcon: {
    width: rs.ms(32),
    height: rs.ms(32),
    borderRadius: rs.ms(16),
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  helplineNumber: {
    ...TYPOGRAPHY.body,
    fontWeight: '700',
    color: COLORS.white,
  },
  helplineTileLabel: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
});
