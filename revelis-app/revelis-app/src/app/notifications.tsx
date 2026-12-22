import React, { useEffect, useState } from 'react';
import { View, ScrollView, Pressable, StyleSheet } from 'react-native';
import { Text } from '@/components/ui/AppText';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import * as haptics from '@/lib/haptics';
import { Ticket, Users, Tag, Clock, Shield, Bell, Flame, ChevronRight } from 'lucide-react-native';
import { COLORS, TYPOGRAPHY, FONTS, SPACING, RADIUS, HOLO_SHIMMER } from '@/constants/theme';
import { SCREEN_PADDING } from '@/constants/layout';
import { GlassBackButton, SafeAreaWrapper } from '@/components/ui';
import ShimmerBorder from '@/components/ui/ShimmerBorder';
import { useNotificationsStore } from '@/stores/notifications.store';
import { useNotificationPrefs } from '@/stores/notificationPrefs.store';
import { useAuthStore } from '@/stores/auth.store';
import { eventService } from '@/services';
import { NotificationListSkeleton } from '@/components/skeletons';
import { useDelayedLoading } from '@/hooks/useDelayedLoading';
import type { Event, Notification } from '@/types';
import * as rs from '@/lib/responsive';

const FILTER_TABS = ['All', 'Bookings', 'Social', 'Offers'] as const;
type FilterTab = (typeof FILTER_TABS)[number];

const AMBER = '#F5A623';
const BLUE = '#7FA8FF';

interface NotifItem {
  id: string;
  category: string;
  title: string;
  body: string;
  time: string;
  isNew: boolean;
  actionUrl?: string;
}

function relativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diffMs / 60_000);
  if (min < 1) return 'Just now';
  if (min < 60) return `${min}m ago`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d ago`;
  const w = Math.floor(d / 7);
  if (w < 5) return `${w}w ago`;
  const mo = Math.floor(d / 30);
  if (mo < 12) return `${mo}mo ago`;
  return `${Math.floor(d / 365)}y ago`;
}

// Per-category coloured icon (same treatment as the wallet transaction rows).
function notifMeta(category: string) {
  switch (category) {
    case 'booking':
      return { Icon: Ticket, tint: COLORS.neonPink };
    case 'social':
      return { Icon: Users, tint: COLORS.royalPurple };
    case 'offers':
    case 'promo':
      return { Icon: Tag, tint: AMBER };
    case 'reminder':
      return { Icon: Clock, tint: BLUE };
    case 'safety':
      return { Icon: Shield, tint: COLORS.danger };
    default:
      return { Icon: Bell, tint: COLORS.textSecondary };
  }
}

function tabMatches(category: string, tab: FilterTab): boolean {
  if (tab === 'All') return true;
  if (tab === 'Bookings') return category === 'booking';
  if (tab === 'Social') return category === 'social';
  if (tab === 'Offers') return category === 'offers';
  return false;
}

function NotifRow({
  notif,
  index,
  delayBase,
  onPress,
}: {
  notif: NotifItem;
  index: number;
  delayBase: number;
  onPress?: () => void;
}) {
  const { Icon, tint } = notifMeta(notif.category);
  return (
    <Animated.View entering={FadeInDown.delay(delayBase + index * 50).duration(300)}>
      <Pressable
        style={styles.notifCard}
        onPress={onPress}
        disabled={!onPress}
        accessibilityRole={onPress ? 'button' : undefined}
      >
        <View style={[styles.notifIcon, { backgroundColor: `${tint}1F` }]}>
          <Icon size={rs.ms(18)} color={tint} strokeWidth={2.5} />
        </View>
        <View style={styles.notifInfo}>
          <Text style={styles.notifTitle} numberOfLines={2}>{notif.title}</Text>
          <Text style={styles.notifBody} numberOfLines={2}>{notif.body}</Text>
        </View>
        <View style={styles.notifRight}>
          <Text style={styles.notifTime}>{notif.time}</Text>
        </View>
      </Pressable>
    </Animated.View>
  );
}

// "Trending near you" — real events ranked by booking velocity, rendered as a
// tappable rail at the top of the feed. These mirror exactly what the daily
// trending push surfaces.
function TrendingRow({ event, index }: { event: Event; index: number }) {
  const router = useRouter();
  const score = event.trendingScore ?? 0;
  const sub = score > 0 ? `${score} booked this week · ${event.city}` : `Trending · ${event.city}`;
  return (
    <Animated.View entering={FadeInDown.delay(60 + index * 50).duration(300)}>
      <Pressable
        style={styles.notifCard}
        onPress={() => {
          haptics.tap();
          router.push(`/event/${event.id}` as any);
        }}
        accessibilityRole="button"
        accessibilityLabel={`Trending: ${event.title}`}
      >
        <View style={[styles.notifIcon, { backgroundColor: `${COLORS.neonPink}1F` }]}>
          <Flame size={rs.ms(18)} color={COLORS.neonPink} strokeWidth={2.5} />
        </View>
        <View style={styles.notifInfo}>
          <Text style={styles.notifTitle} numberOfLines={2}>{event.title}</Text>
          <Text style={styles.notifBody} numberOfLines={1}>{sub}</Text>
        </View>
        <View style={styles.notifRight}>
          <ChevronRight size={rs.ms(16)} color={COLORS.mutedText} />
        </View>
      </Pressable>
    </Animated.View>
  );
}

export default function NotificationsScreen() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const loadNotifications = useNotificationsStore((s) => s.loadNotifications);
  const markAllRead = useNotificationsStore((s) => s.markAllRead);
  const isLoading = useNotificationsStore((s) => s.isLoading);
  const [activeTab, setActiveTab] = useState<FilterTab>('All');
  const [trending, setTrending] = useState<Event[]>([]);
  const [trendingLoading, setTrendingLoading] = useState(true);

  // The inbox only shows UNREAD notifications. On open we snapshot them so they
  // stay visible this session, then mark them all read — which clears the bell
  // dot and means they're "seen": next time the inbox opens they're gone. Tapping
  // one removes it immediately.
  const [seen, setSeen] = useState<Notification[] | null>(null);

  useEffect(() => {
    if (!user) return;
    let active = true;
    (async () => {
      await loadNotifications(user.id);
      if (!active) return;
      const unread = useNotificationsStore.getState().notifications.filter((n) => !n.isRead);
      setSeen(unread);
      if (unread.length > 0) void markAllRead(user.id);
    })();
    return () => {
      active = false;
    };
  }, [user]);

  const dismiss = (id: string) => setSeen((prev) => (prev ? prev.filter((n) => n.id !== id) : prev));

  // Load real trending events for the feed, and keep the scheduled daily digest
  // in sync with the freshest top event while we're here.
  useEffect(() => {
    let active = true;
    setTrendingLoading(true);
    eventService
      .getTrendingEvents(user?.city ?? '')
      .then((events) => {
        if (active) setTrending(events.slice(0, 5));
      })
      .catch(() => {})
      .finally(() => {
        if (active) setTrendingLoading(false);
      });
    useNotificationPrefs.getState().syncDigest(user?.city);
    return () => {
      active = false;
    };
  }, [user?.city]);

  // First-load skeleton: only while both sources are still loading and we have
  // nothing to show yet. The delayed gate skips it for fast/cached loads and
  // prevents the "You're all caught up" empty text from flashing.
  const showSkeleton = useDelayedLoading(
    (isLoading || trendingLoading) && seen === null && trending.length === 0,
  );

  // Only the unread snapshot is shown — read/seen notifications are gone from the
  // inbox. No placeholder data.
  const mappedStore: NotifItem[] = (seen ?? []).map((n) => ({
    id: n.id,
    category: n.type === 'promo' ? 'offers' : n.type,
    title: n.title,
    body: n.body,
    time: relativeTime(n.createdAt),
    isNew: true,
    actionUrl: n.actionUrl,
  }));

  const filtered = mappedStore.filter((n) => tabMatches(n.category, activeTab));
  // Trending only shows under the "All" and "Offers" tabs (it's discovery, not an
  // account event).
  const showTrending = (activeTab === 'All' || activeTab === 'Offers') && trending.length > 0;

  const onNotifPress = (notif: NotifItem) => {
    // The notification has been opened → remove it from the inbox.
    dismiss(notif.id);
    if (notif.actionUrl) {
      haptics.tap();
      router.push(notif.actionUrl as any);
    }
  };

  return (
    <SafeAreaWrapper>
      <View style={styles.header}>
        <GlassBackButton onPress={() => router.back()} />
        <Text style={styles.headerTitle}>Notifications</Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        {/* Filter Tabs — active = holo shimmer border over the same dark bg */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          showsVerticalScrollIndicator={false}
          bounces={false}
          contentContainerStyle={styles.filterRow}
        >
          {FILTER_TABS.map((tab) => {
            const active = activeTab === tab;
            const inner = (
              <Pressable
                onPress={() => {
                  haptics.tap();
                  setActiveTab(tab);
                }}
                style={styles.chipContent}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                accessibilityLabel={tab}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{tab}</Text>
              </Pressable>
            );

            if (active) {
              return (
                <ShimmerBorder
                  key={tab}
                  borderRadius={999}
                  borderWidth={1.5}
                  innerColor={COLORS.glassCard}
                  colors={HOLO_SHIMMER}
                  spinDuration={4800}
                  innerStyle={styles.chipShimmerInner}
                >
                  {inner}
                </ShimmerBorder>
              );
            }
            return (
              <View key={tab} style={styles.chip}>
                {inner}
              </View>
            );
          })}
        </ScrollView>

        {/* First-load skeleton — stands in for the whole feed */}
        {showSkeleton && <NotificationListSkeleton count={6} />}

        {/* Trending near you — real, booking-velocity-ranked events */}
        {!showSkeleton && showTrending && (
          <>
            <Text style={styles.sectionLabel}>Trending near you</Text>
            {trending.map((event, index) => (
              <TrendingRow key={event.id} event={event} index={index} />
            ))}
          </>
        )}

        {/* Unread notifications — removed once seen/opened */}
        {filtered.length > 0 && (
          <>
            <Text style={[styles.sectionLabel, showTrending && { marginTop: SPACING.lg }]}>New</Text>
            {filtered.map((notif, index) => (
              <NotifRow
                key={notif.id}
                notif={notif}
                index={index}
                delayBase={80}
                onPress={() => onNotifPress(notif)}
              />
            ))}
          </>
        )}

        {/* Empty state */}
        {!showSkeleton && filtered.length === 0 && !showTrending && (
          <Text style={styles.emptyText}>You're all caught up</Text>
        )}

        <View style={{ height: rs.ms(40) }} />
      </ScrollView>
    </SafeAreaWrapper>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingHorizontal: SCREEN_PADDING,
    height: rs.ms(56),
  },
  headerTitle: {
    ...TYPOGRAPHY.body,
    fontSize: rs.fs(17),
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  scrollContent: {
    paddingHorizontal: SCREEN_PADDING,
    paddingBottom: rs.ms(40),
  },

  // Filter chips (mirrors the wallet screen)
  filterRow: {
    gap: SPACING.sm,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.lg,
  },
  chip: {
    borderRadius: rs.ms(999),
    backgroundColor: COLORS.glassCard,
    borderWidth: 1,
    borderColor: COLORS.stroke,
  },
  chipShimmerInner: {
    borderRadius: rs.ms(999),
  },
  chipContent: {
    paddingHorizontal: SPACING.lg,
    paddingVertical: rs.ms(8),
  },
  chipText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  chipTextActive: {
    color: COLORS.white,
  },

  sectionLabel: {
    fontFamily: FONTS.medium,
    fontSize: rs.fs(11),
    color: COLORS.textSecondary,
    marginBottom: SPACING.md,
    textTransform: 'uppercase',
    letterSpacing: 1.5,
    fontWeight: '700',
  },

  // Notification rows (transaction-row style from the wallet)
  notifCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.glassCard,
    borderWidth: 1,
    borderColor: COLORS.stroke,
    borderRadius: RADIUS.card,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    marginBottom: SPACING.sm,
  },
  notifIcon: {
    width: rs.ms(40),
    height: rs.ms(40),
    borderRadius: rs.ms(20),
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.md,
  },
  notifInfo: {
    flex: 1,
    marginRight: SPACING.md,
  },
  notifTitle: {
    ...TYPOGRAPHY.bodySmall,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  notifBody: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    marginTop: rs.ms(2),
    lineHeight: rs.fs(18),
  },
  notifRight: {
    alignItems: 'flex-end',
  },
  notifTime: {
    ...TYPOGRAPHY.caption,
    color: COLORS.mutedText,
    fontSize: rs.fs(11),
  },
  emptyText: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.mutedText,
    textAlign: 'center',
    marginTop: SPACING.xxxl,
  },
});
