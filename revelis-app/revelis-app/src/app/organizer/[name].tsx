import React from 'react';
import { View, Image, ScrollView, Pressable, StyleSheet } from 'react-native';
import { Text } from '@/components/ui/AppText';
import Svg, { Defs, LinearGradient as SvgGradient, Stop, Circle } from 'react-native-svg';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS, TYPOGRAPHY, SPACING, RADIUS } from '@/constants/theme';
import { SCREEN_PADDING } from '@/constants/layout';
import { GlassBackButton, Divider } from '@/components/ui';
import {
  IconShare,
  IconCalendar,
  IconLocation,
  IconCheck,
  IconChevronRight,
} from '@/components/icons';
import { useOrganizer } from '@/features/organizers';
import { OrganizerEventListSkeleton } from '@/components/skeletons';
import * as rs from '@/lib/responsive';

const AVATAR_SIZE = 124;
const AVATAR_STROKE = 3;
const AVATAR_R = AVATAR_SIZE / 2 - AVATAR_STROKE / 2;
const AVATAR_IMG = AVATAR_SIZE - AVATAR_STROKE * 2;

function formatShortDate(iso?: string): string {
  if (!iso) return 'Date TBA';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Date TBA';
  return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
}

export default function OrganizerDetailScreen() {
  const { name: rawParam } = useLocalSearchParams<{ name: string }>();
  // The route param is the organizer slug or id (from the event page). Older
  // name-based links still resolve gracefully to an empty profile.
  const idOrSlug = decodeURIComponent(rawParam ?? '');
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const { data: org, isLoading } = useOrganizer(idOrSlug);

  const name = org?.name ?? 'Organizer';
  const events = org?.events ?? [];
  const bio =
    org?.bio ||
    org?.description ||
    'Curating live experiences. Verified for trusted ticketing, safety, and seamless refunds.';

  return (
    <View style={styles.screen}>
      <View style={[styles.floatingNav, { top: insets.top + SPACING.sm }]}>
        <GlassBackButton onPress={() => router.back()} accessibilityLabel="Back" />
        <Pressable style={styles.navCircle} accessibilityRole="button" accessibilityLabel={`Share ${name}`}>
          <IconShare size={rs.ms(18)} color={COLORS.textPrimary} />
        </Pressable>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingTop: insets.top + 64, paddingBottom: insets.bottom + SPACING.xxl }}
      >
        {/* Hero — gradient-ring logo */}
        <View style={styles.hero}>
          <View style={styles.avatarWrap}>
            {org?.logoUrl ? (
              <Image source={{ uri: org.logoUrl }} style={styles.avatarImg} />
            ) : (
              <View style={[styles.avatarImg, styles.avatarFallback]}>
                <Text style={styles.avatarInitial}>{name.charAt(0).toUpperCase()}</Text>
              </View>
            )}
            <Svg width={AVATAR_SIZE} height={AVATAR_SIZE} style={StyleSheet.absoluteFill} pointerEvents="none">
              <Defs>
                <SvgGradient id="orgRing" x1="0%" y1="0%" x2="100%" y2="100%">
                  <Stop offset="0%" stopColor="#FF4FA3" />
                  <Stop offset="50%" stopColor="#A35CFF" />
                  <Stop offset="100%" stopColor="#4B54FF" />
                </SvgGradient>
              </Defs>
              <Circle cx={AVATAR_SIZE / 2} cy={AVATAR_SIZE / 2} r={AVATAR_R} stroke="url(#orgRing)" strokeWidth={AVATAR_STROKE} fill="none" />
            </Svg>
          </View>

          <View style={styles.nameRow}>
            <Text style={styles.name}>{name}</Text>
            {org?.verified ? (
              <View style={styles.verifiedBadge}>
                <IconCheck size={rs.ms(9)} color={COLORS.white} />
              </View>
            ) : null}
          </View>
          <Text style={styles.role}>Event Organizer{org?.city ? ` · ${org.city}` : ''}</Text>

          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{events.length}</Text>
              <Text style={styles.statLabel}>{events.length === 1 ? 'Event' : 'Events'}</Text>
            </View>
            {org?.city ? (
              <>
                <View style={styles.statDivider} />
                <View style={styles.statItem}>
                  <Text style={styles.statValue} numberOfLines={1}>{org.city}</Text>
                  <Text style={styles.statLabel}>Based in</Text>
                </View>
              </>
            ) : null}
          </View>
        </View>

        <View style={styles.body}>
          <Text style={styles.sectionTitle}>About</Text>
          <Text style={styles.bio}>{bio}</Text>

          <Divider spacing={SPACING.xl} />

          <Text style={styles.sectionTitle}>Events</Text>

          {isLoading ? (
            <OrganizerEventListSkeleton count={3} />
          ) : events.length === 0 ? (
            <Text style={styles.emptyText}>No published events yet.</Text>
          ) : (
            <View style={styles.eventList}>
              {events.map((e) => (
                <Pressable
                  key={e.id}
                  style={styles.eventRow}
                  onPress={() => router.push(`/event/${e.id}` as any)}
                  accessibilityRole="button"
                  accessibilityLabel={`Event: ${e.title}`}
                >
                  {e.images?.[0] ? (
                    <Image source={{ uri: e.images[0] }} style={styles.eventThumb} />
                  ) : (
                    <View style={styles.eventThumb} />
                  )}
                  <View style={styles.eventInfo}>
                    <Text style={styles.eventTitle} numberOfLines={1}>{e.title}</Text>
                    <View style={styles.eventMetaRow}>
                      <IconCalendar size={rs.ms(12)} color={COLORS.textSecondary} />
                      <Text style={styles.eventMeta} numberOfLines={1}>{formatShortDate(e.startDate)}</Text>
                    </View>
                    <View style={styles.eventMetaRow}>
                      <IconLocation size={rs.ms(12)} color={COLORS.textSecondary} />
                      <Text style={styles.eventMeta} numberOfLines={1}>{e.venue?.name ?? 'Venue TBA'}</Text>
                    </View>
                  </View>
                  <IconChevronRight size={rs.ms(16)} color={COLORS.textSecondary} />
                </Pressable>
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.appBlack },
  floatingNav: {
    position: 'absolute',
    left: SCREEN_PADDING,
    right: SCREEN_PADDING,
    zIndex: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  navCircle: {
    width: rs.ms(40),
    height: rs.ms(40),
    borderRadius: rs.ms(20),
    backgroundColor: 'rgba(0,0,0,0.4)',
    borderWidth: 1,
    borderColor: COLORS.stroke,
    justifyContent: 'center',
    alignItems: 'center',
  },
  hero: { alignItems: 'center', paddingHorizontal: SCREEN_PADDING },
  avatarWrap: { width: AVATAR_SIZE, height: AVATAR_SIZE, alignItems: 'center', justifyContent: 'center' },
  avatarImg: { width: AVATAR_IMG, height: AVATAR_IMG, borderRadius: AVATAR_IMG / 2, backgroundColor: COLORS.glassCard },
  avatarFallback: { alignItems: 'center', justifyContent: 'center' },
  avatarInitial: { ...TYPOGRAPHY.sectionTitle, color: COLORS.lavender, fontWeight: '700' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs, marginTop: SPACING.lg },
  name: { ...TYPOGRAPHY.title, color: COLORS.white, fontWeight: '700', textAlign: 'center' },
  verifiedBadge: { width: rs.ms(16), height: rs.ms(16), borderRadius: rs.ms(8), backgroundColor: COLORS.success, justifyContent: 'center', alignItems: 'center' },
  role: { ...TYPOGRAPHY.bodySmall, color: COLORS.textSecondary, marginTop: rs.ms(4) },
  statsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACING.lg, marginTop: SPACING.xl },
  statItem: { alignItems: 'center', minWidth: rs.ms(64) },
  statValue: { ...TYPOGRAPHY.body, color: COLORS.white, fontWeight: '700' },
  statLabel: { ...TYPOGRAPHY.caption, color: COLORS.mutedText, marginTop: rs.ms(2) },
  statDivider: { width: StyleSheet.hairlineWidth, height: rs.ms(28), backgroundColor: COLORS.stroke },
  body: { paddingHorizontal: SCREEN_PADDING, marginTop: SPACING.xl },
  sectionTitle: { ...TYPOGRAPHY.body, color: COLORS.textPrimary, fontWeight: '600', marginBottom: SPACING.sm },
  bio: { ...TYPOGRAPHY.bodySmall, color: COLORS.textSecondary, lineHeight: rs.fs(22) },
  loadingWrap: { paddingVertical: SPACING.xl, alignItems: 'center' },
  emptyText: { ...TYPOGRAPHY.bodySmall, color: COLORS.mutedText, paddingVertical: SPACING.lg },
  eventList: { gap: SPACING.md },
  eventRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    backgroundColor: COLORS.glassCard,
    borderRadius: RADIUS.card,
    padding: SPACING.sm,
  },
  eventThumb: { width: rs.ms(56), height: rs.ms(56), borderRadius: RADIUS.card - 6, backgroundColor: COLORS.deepSurface },
  eventInfo: { flex: 1, gap: rs.ms(3) },
  eventTitle: { ...TYPOGRAPHY.bodySmall, color: COLORS.textPrimary, fontWeight: '600' },
  eventMetaRow: { flexDirection: 'row', alignItems: 'center', gap: rs.ms(5) },
  eventMeta: { ...TYPOGRAPHY.caption, color: COLORS.textSecondary, flex: 1 },
});
