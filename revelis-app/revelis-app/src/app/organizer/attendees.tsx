import React, { useState } from 'react';
import { View, ScrollView, FlatList, Pressable, StyleSheet } from 'react-native';
import { Text, TextInput } from '@/components/ui/AppText';
import { useRouter } from 'expo-router';
import SafeAreaWrapper from '@/components/ui/SafeAreaWrapper';
import ScreenHeader from '@/components/ui/ScreenHeader';
import GlassCard from '@/components/ui/GlassCard';
import GradientButton from '@/components/ui/GradientButton';
import Chip from '@/components/ui/Chip';
import { IconSearch, IconDownload } from '@/components/icons';
import {
  COLORS,
  TYPOGRAPHY,
  FONTS,
  SPACING,
  RADIUS,
} from '@/constants/theme';
import { SCREEN_PADDING } from '@/constants/layout';
import { stripLeadingSpace } from '@/lib/text';
import * as rs from '@/lib/responsive';

const FILTERS = ['All', 'Checked-in', 'Pending', 'VIP', 'Couple', 'Group'];

const STATS = [
  { label: 'Checked-in', value: '1,203', color: COLORS.success },
  { label: 'Pending', value: '644', color: COLORS.warning },
  { label: 'VIP', value: '180', color: COLORS.neonPink },
  { label: 'Groups', value: '45', color: COLORS.electricBlue },
];

interface Attendee {
  id: string;
  name: string;
  initials: string;
  ticketType: string;
  ticketColor: string;
  status: string;
  statusColor: string;
  gate: string;
  time: string;
}

const ATTENDEES: Attendee[] = [
  { id: '1', name: 'Riya Trivedi', initials: 'RT', ticketType: 'VIP Circle', ticketColor: COLORS.neonPink, status: 'Checked-in', statusColor: COLORS.success, gate: 'Gate 1', time: '6:30 PM' },
  { id: '2', name: 'Karan Shah', initials: 'KS', ticketType: 'Couple Pass', ticketColor: COLORS.royalPurple, status: 'Pending', statusColor: COLORS.warning, gate: 'Gate 3', time: '--' },
  { id: '3', name: 'Neha Patel', initials: 'NP', ticketType: 'General', ticketColor: COLORS.electricBlue, status: 'Checked-in', statusColor: COLORS.success, gate: 'Gate 2', time: '7:15 PM' },
  { id: '4', name: 'Aditya Mehta', initials: 'AM', ticketType: 'VIP Circle', ticketColor: COLORS.neonPink, status: 'Checked-in', statusColor: COLORS.success, gate: 'Gate 1', time: '6:45 PM' },
  { id: '5', name: 'Priya Desai', initials: 'PD', ticketType: 'Family Pack', ticketColor: COLORS.cyanGlow, status: 'Pending', statusColor: COLORS.warning, gate: 'Gate 2', time: '--' },
  { id: '6', name: 'Rohit Joshi', initials: 'RJ', ticketType: 'General', ticketColor: COLORS.electricBlue, status: 'Checked-in', statusColor: COLORS.success, gate: 'Gate 3', time: '7:30 PM' },
  { id: '7', name: 'Sonal Bhatt', initials: 'SB', ticketType: 'Couple Pass', ticketColor: COLORS.royalPurple, status: 'Checked-in', statusColor: COLORS.success, gate: 'Gate 1', time: '7:00 PM' },
  { id: '8', name: 'Vivek Rana', initials: 'VR', ticketType: 'General', ticketColor: COLORS.electricBlue, status: 'Pending', statusColor: COLORS.warning, gate: 'Gate 2', time: '--' },
];

export default function Attendees() {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState('All');

  const filteredAttendees = ATTENDEES.filter((a) => {
    const matchesSearch =
      search === '' || a.name.toLowerCase().includes(search.toLowerCase());
    const matchesFilter =
      activeFilter === 'All' || a.status === activeFilter;
    return matchesSearch && matchesFilter;
  });

  const renderAttendee = ({ item }: { item: Attendee }) => (
    <GlassCard style={styles.attendeeCard} hasBorder={false}>
      <View style={styles.attendeeRow}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{item.initials}</Text>
        </View>
        <View style={styles.attendeeInfo}>
          <Text style={styles.attendeeName}>{item.name}</Text>
          <View style={styles.attendeeMeta}>
            <View style={[styles.ticketBadge, { backgroundColor: item.ticketColor + '1A' }]}>
              <Text style={[styles.ticketBadgeText, { color: item.ticketColor }]}>{item.ticketType}</Text>
            </View>
          </View>
        </View>
        <View style={styles.attendeeRight}>
          <View style={[styles.statusDot, { backgroundColor: item.statusColor }]} />
          <Text style={[styles.statusLabel, { color: item.statusColor }]}>{item.status}</Text>
          <Text style={styles.gateText}>{item.gate}</Text>
          <Text style={styles.timeText}>{item.time}</Text>
        </View>
      </View>
    </GlassCard>
  );

  return (
    <SafeAreaWrapper>
      <ScreenHeader
        title="Attendees"
        showBack
        onBack={() => router.back()}
      />
      <View style={styles.container}>
        <View style={styles.headerSection}>
          <View style={styles.eventSelectorRow}>
            <Text style={styles.subtitle}>Manage your event attendees</Text>
            <Text style={styles.totalCount}>1,847 Attendees</Text>
          </View>

          <View style={styles.searchRow}>
            <View style={styles.searchBar}>
              <IconSearch size={rs.ms(18)} color={COLORS.mutedText} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search attendees..."
                placeholderTextColor={COLORS.mutedText}
                value={search}
                onChangeText={(t) => setSearch(stripLeadingSpace(t))}
                accessibilityLabel="Search attendees"
              />
            </View>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterRow}
            style={styles.filterScroll}
          >
            {FILTERS.map((filter) => (
              <Chip
                key={filter}
                label={filter}
                isSelected={activeFilter === filter}
                onPress={() => setActiveFilter(filter)}
              />
            ))}
          </ScrollView>

          <View style={styles.statsRow}>
            {STATS.map((stat, idx) => (
              <View key={idx} style={styles.statItem}>
                <Text style={[styles.statValue, { color: stat.color }]}>{stat.value}</Text>
                <Text style={styles.statLabel}>{stat.label}</Text>
              </View>
            ))}
          </View>
        </View>

        <FlatList
          data={filteredAttendees}
          renderItem={renderAttendee}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />

        <View style={styles.bulkActions}>
          <GradientButton
            title="Check-in All Pending"
            onPress={() => {}}
            size="md"
          />
          <GradientButton
            title="Export List"
            onPress={() => {}}
            size="md"
            variant="outline"
            icon={<IconDownload size={rs.ms(16)} color={COLORS.textPrimary} />}
          />
        </View>
      </View>
    </SafeAreaWrapper>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  headerSection: { paddingHorizontal: SCREEN_PADDING },
  eventSelectorRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.lg,
  },
  subtitle: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
    flex: 1,
  },
  totalCount: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.neonPink,
    fontWeight: '600',
  },
  searchRow: { marginBottom: SPACING.md },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0D0D0F',
    borderRadius: rs.ms(14),
    borderWidth: 1,
    borderColor: 'rgba(70,70,82,1)',
    paddingHorizontal: SPACING.lg,
    height: rs.ms(52),
    gap: SPACING.sm,
  },
  searchInput: {
    flex: 1,
    fontFamily: FONTS.medium,
    fontSize: rs.fs(15),
    color: COLORS.textPrimary,
  },
  filterScroll: { marginBottom: SPACING.lg },
  filterRow: { gap: SPACING.sm },
  statsRow: {
    flexDirection: 'row',
    marginBottom: SPACING.lg,
    gap: SPACING.sm,
  },
  statItem: {
    flex: 1,
    backgroundColor: COLORS.glassCard,
    borderRadius: RADIUS.card,
    padding: SPACING.md,
    alignItems: 'center',
  },
  statValue: {
    ...TYPOGRAPHY.body,
    fontWeight: '700',
  },
  statLabel: {
    ...TYPOGRAPHY.label,
    color: COLORS.textSecondary,
    marginTop: rs.ms(2),
  },
  listContent: {
    paddingHorizontal: SCREEN_PADDING,
    paddingBottom: SPACING.xl,
  },
  attendeeCard: {
    padding: SPACING.md,
    marginBottom: SPACING.sm,
  },
  attendeeRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: rs.ms(40),
    height: rs.ms(40),
    borderRadius: rs.ms(20),
    backgroundColor: COLORS.royalPurple + '30',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SPACING.md,
  },
  avatarText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.royalPurple,
    fontWeight: '700',
  },
  attendeeInfo: { flex: 1 },
  attendeeName: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textPrimary,
    fontWeight: '500',
  },
  attendeeMeta: {
    flexDirection: 'row',
    marginTop: rs.ms(4),
  },
  ticketBadge: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: rs.ms(2),
    borderRadius: RADIUS.chip,
  },
  ticketBadgeText: {
    ...TYPOGRAPHY.label,
    fontWeight: '500',
  },
  attendeeRight: {
    alignItems: 'flex-end',
    marginLeft: SPACING.sm,
  },
  statusDot: {
    width: rs.ms(6),
    height: rs.ms(6),
    borderRadius: rs.ms(3),
    marginBottom: rs.ms(2),
  },
  statusLabel: {
    ...TYPOGRAPHY.label,
    fontWeight: '500',
  },
  gateText: {
    ...TYPOGRAPHY.label,
    color: COLORS.textSecondary,
    marginTop: rs.ms(2),
  },
  timeText: {
    ...TYPOGRAPHY.label,
    color: COLORS.mutedText,
  },
  bulkActions: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: SPACING.md,
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: rs.ms(16),
    paddingBottom: SPACING.lg,
    backgroundColor: COLORS.appBlack,
    borderTopWidth: 1,
    borderTopColor: COLORS.stroke,
  },
});
