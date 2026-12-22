import React, { useState } from 'react';
import { View, ScrollView, FlatList, Image, Pressable, StyleSheet } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as haptics from '@/lib/haptics';
import { COLORS, GRADIENTS, TYPOGRAPHY, SPACING, RADIUS, EFFECTS } from '@/constants/theme';
import { SCREEN_PADDING, SCREEN_WIDTH } from '@/constants/layout';
import {
  GlassCard,
  GradientButton,
  MatchBadge,
  AvatarStack,
  SafeAreaWrapper,
  ScreenHeader,
  Chip,
} from '@/components/ui';
import { IconShare, IconHeart, IconSafety, IconCheck } from '@/components/icons';
import * as rs from '@/lib/responsive';

interface Person {
  id: string;
  name: string;
  avatar: string;
  matchPercent: number;
  tag: string;
  isVerified: boolean;
  isFollowing: boolean;
}

interface CollegeGroup {
  id: string;
  name: string;
  count: number;
  avatar: string;
}

const MOCK_FRIENDS: Person[] = [
  { id: '1', name: 'Karan Shah', avatar: '', matchPercent: 88, tag: 'Your friend', isVerified: true, isFollowing: false },
  { id: '2', name: 'Riya Patel', avatar: '', matchPercent: 76, tag: 'Your friend', isVerified: true, isFollowing: false },
  { id: '3', name: 'Harsh Mehta', avatar: '', matchPercent: 82, tag: 'Your friend', isVerified: true, isFollowing: false },
];

const MOCK_SIMILAR: Person[] = [
  { id: '5', name: 'Aishwarya', avatar: '', matchPercent: 0, tag: 'Similar vibe', isVerified: true, isFollowing: false },
  { id: '6', name: 'Mehul', avatar: '', matchPercent: 0, tag: 'Similar vibe', isVerified: true, isFollowing: false },
  { id: '7', name: 'Neha', avatar: '', matchPercent: 0, tag: 'Similar vibe', isVerified: false, isFollowing: false },
  { id: '8', name: 'Dhruv', avatar: '', matchPercent: 0, tag: 'Similar vibe', isVerified: true, isFollowing: false },
  { id: '9', name: 'Palak', avatar: '', matchPercent: 0, tag: 'Similar vibe', isVerified: false, isFollowing: false },
];

const MOCK_VERIFIED: Person[] = [
  { id: '10', name: 'Ankit Rajput', avatar: '', matchPercent: 0, tag: 'Verified', isVerified: true, isFollowing: false },
  { id: '11', name: 'Simran Patel', avatar: '', matchPercent: 0, tag: 'Verified', isVerified: true, isFollowing: false },
];

const MOCK_COLLEGES: CollegeGroup[] = [
  { id: 'c1', name: 'LD College', count: 125, avatar: '' },
  { id: 'c2', name: 'IIT', count: 61, avatar: '' },
  { id: 'c3', name: 'GLS University', count: 84, avatar: '' },
];

interface CreatorCircle {
  id: string;
  name: string;
  by: string;
  count: number;
  avatar: string;
}

const MOCK_CIRCLES: CreatorCircle[] = [
  { id: 'cr1', name: 'Garba Beats Club', by: 'DJ Mira', count: 41, avatar: '' },
  { id: 'cr2', name: 'Ahmedabad Nightlife', by: 'Krish Dave', count: 19, avatar: '' },
];

const AVATAR_COLORS = [COLORS.neonPink, COLORS.electricBlue, COLORS.royalPurple, COLORS.cyanGlow, COLORS.violet];

function AvatarPlaceholder({ name, size = 44, index = 0 }: { name: string; size?: number; index?: number }) {
  return (
    <View
      style={[
        styles.avatarPlaceholder,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: AVATAR_COLORS[index % AVATAR_COLORS.length],
        },
      ]}
    >
      <Text style={[styles.avatarInitial, { fontSize: size * 0.38 }]}>
        {name.charAt(0).toUpperCase()}
      </Text>
    </View>
  );
}

function PersonRow({ person, index }: { person: Person; index: number }) {
  const [following, setFollowing] = useState(person.isFollowing);

  return (
    <View style={styles.personRow}>
      <AvatarPlaceholder name={person.name} size={rs.ms(44)} index={index} />
      <View style={styles.personInfo}>
        <View style={styles.personNameRow}>
          <Text style={styles.personName}>{person.name}</Text>
          {person.isVerified && (
            <View style={styles.verifiedDot}>
              <IconCheck size={rs.ms(10)} color={COLORS.white} />
            </View>
          )}
        </View>
        <Text style={styles.personTag}>{person.tag}</Text>
      </View>
      <MatchBadge score={person.matchPercent} size="sm" />
      <Pressable
        style={[styles.followBtn, following && styles.followBtnActive]}
        onPress={() => {
          haptics.tap();
          setFollowing(!following);
        }}
        accessibilityRole="button"
        accessibilityLabel={following ? `Unfollow ${person.name}` : `Follow ${person.name}`}
        accessibilityState={{ selected: following }}
      >
        <Text style={[styles.followText, following && styles.followTextActive]}>
          {following ? 'Following' : 'Follow'}
        </Text>
      </Pressable>
    </View>
  );
}

export default function WhosGoingScreen() {
  const { eventId } = useLocalSearchParams<{ eventId: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const allAvatars = [...MOCK_FRIENDS, ...MOCK_SIMILAR].map((p) => ({
    id: p.id,
    name: p.name,
  }));

  return (
    <SafeAreaWrapper>
      <ScreenHeader
        title="Who's going"
        showBack
        onBack={() => router.back()}
        rightActions={
          <View style={styles.headerRight}>
            <Pressable
              onPress={() => haptics.tap()}
              accessibilityRole="button"
              accessibilityLabel="Share"
              hitSlop={8}
            >
              <IconShare size={rs.ms(20)} color={COLORS.textPrimary} />
            </Pressable>
            <Pressable
              onPress={() => haptics.tap()}
              style={{ marginLeft: SPACING.lg }}
              accessibilityRole="button"
              accessibilityLabel="Save event"
              hitSlop={8}
            >
              <IconHeart size={rs.ms(20)} color={COLORS.textPrimary} />
            </Pressable>
          </View>
        }
      />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Subtitle */}
        <Text style={styles.pageSubtitle}>See who's coming and find your people</Text>

        {/* Avatar cluster */}
        <View style={styles.clusterSection}>
          <AvatarStack users={allAvatars} maxVisible={6} size={rs.ms(48)} extraCount={1200} />
          <Text style={styles.clusterCount}>1.2K people going</Text>
          <Text style={styles.clusterFriends}>You + 32 friends</Text>
        </View>

        {/* Friends going */}
        <Text style={styles.sectionTitle}>Friends going</Text>
        {MOCK_FRIENDS.map((person, i) => (
          <PersonRow key={person.id} person={person} index={i} />
        ))}

        {/* People with similar vibe */}
        <Text style={[styles.sectionTitle, { marginTop: SPACING.xxl }]}>People with similar vibe</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.horizontalList}
        >
          {MOCK_SIMILAR.map((person, i) => (
            <GlassCard key={person.id} hasBorder={false} borderRadius={RADIUS.card}>
              <View style={styles.vibeCard}>
                <AvatarPlaceholder name={person.name} size={rs.ms(56)} index={i + 3} />
                <Text style={styles.vibeCardName}>{person.name}</Text>
              </View>
            </GlassCard>
          ))}
        </ScrollView>

        {/* Verified attendees */}
        <Text style={[styles.sectionTitle, { marginTop: SPACING.xxl }]}>Verified attendees</Text>
        {MOCK_VERIFIED.map((person, i) => (
          <PersonRow key={person.id} person={person} index={i + 7} />
        ))}

        {/* Nearby college groups */}
        <Text style={[styles.sectionTitle, { marginTop: SPACING.xxl }]}>Nearby college groups</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.horizontalList}
        >
          {MOCK_COLLEGES.map((group, i) => (
            <GlassCard key={group.id} hasBorder={false} borderRadius={RADIUS.card}>
              <View style={styles.groupCard}>
                <AvatarPlaceholder name={group.name} size={rs.ms(40)} index={i + 2} />
                <Text style={styles.groupName}>{group.name}</Text>
                <Text style={styles.groupCount}>{group.count} going</Text>
              </View>
            </GlassCard>
          ))}
        </ScrollView>

        {/* Creator circles */}
        <Text style={[styles.sectionTitle, { marginTop: SPACING.xxl }]}>Creator circles</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.horizontalList}
        >
          {MOCK_CIRCLES.map((circle, i) => (
            <GlassCard key={circle.id} hasBorder={false} borderRadius={RADIUS.card}>
              <View style={styles.groupCard}>
                <AvatarPlaceholder name={circle.name} size={rs.ms(40)} index={i + 5} />
                <Text style={styles.groupName}>{circle.name}</Text>
                <Text style={styles.groupBy}>by {circle.by}</Text>
                <Text style={styles.groupCount}>{circle.count} going</Text>
              </View>
            </GlassCard>
          ))}
        </ScrollView>

        {/* Privacy note */}
        <View style={styles.privacyNote}>
          <IconSafety size={rs.ms(16)} color={COLORS.mutedText} />
          <Text style={styles.privacyText}>
            Only visible to verified attendees. Your privacy is our priority.
          </Text>
        </View>

        <View style={{ marginTop: SPACING.xl, marginBottom: SPACING.xxxl }}>
          <GradientButton
            title="Book Now"
            onPress={() => router.push(`/event/pass-select?eventId=${eventId}`)}
            fullWidth
            size="lg"
          />
        </View>
      </ScrollView>
    </SafeAreaWrapper>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: SCREEN_PADDING,
    paddingBottom: rs.ms(40),
  },
  pageSubtitle: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.mutedText,
    textAlign: 'center',
    marginBottom: SPACING.md,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  clusterSection: {
    alignItems: 'center',
    paddingVertical: SPACING.xxl,
  },
  clusterCount: {
    ...TYPOGRAPHY.title,
    color: COLORS.textPrimary,
    marginTop: SPACING.lg,
  },
  clusterFriends: {
    ...TYPOGRAPHY.caption,
    color: COLORS.neonPink,
    marginTop: SPACING.xs,
  },
  sectionTitle: {
    ...TYPOGRAPHY.body,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: SPACING.lg,
  },
  personRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: SPACING.md,
    gap: SPACING.md,
  },
  avatarPlaceholder: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarInitial: {
    color: COLORS.white,
    fontWeight: '600',
  },
  personInfo: {
    flex: 1,
  },
  personNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  personName: {
    ...TYPOGRAPHY.bodySmall,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  verifiedDot: {
    width: rs.ms(16),
    height: rs.ms(16),
    borderRadius: rs.ms(8),
    backgroundColor: COLORS.electricBlue,
    justifyContent: 'center',
    alignItems: 'center',
  },
  personTag: {
    ...TYPOGRAPHY.caption,
    color: COLORS.mutedText,
    marginTop: rs.ms(2),
  },
  followBtn: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs + 2,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: COLORS.neonPink,
  },
  followBtnActive: {
    backgroundColor: `${COLORS.neonPink}1A`,
    borderColor: `${COLORS.neonPink}40`,
  },
  followText: {
    ...TYPOGRAPHY.label,
    color: COLORS.neonPink,
    fontWeight: '600',
  },
  followTextActive: {
    color: COLORS.textSecondary,
  },
  horizontalList: {
    gap: SPACING.md,
    paddingRight: SPACING.lg,
  },
  vibeCard: {
    alignItems: 'center',
    padding: SPACING.lg,
    width: rs.ms(120),
    gap: SPACING.sm,
  },
  vibeCardName: {
    ...TYPOGRAPHY.caption,
    fontWeight: '600',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  groupCard: {
    alignItems: 'center',
    padding: SPACING.lg,
    width: rs.ms(130),
    gap: SPACING.sm,
  },
  groupName: {
    ...TYPOGRAPHY.caption,
    fontWeight: '600',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  groupBy: {
    ...TYPOGRAPHY.label,
    color: COLORS.mutedText,
    fontStyle: 'italic',
  },
  groupCount: {
    ...TYPOGRAPHY.label,
    color: COLORS.mutedText,
  },
  privacyNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    marginTop: SPACING.xxl,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    backgroundColor: COLORS.glassCard,
    borderRadius: RADIUS.card,
  },
  privacyText: {
    flex: 1,
    ...TYPOGRAPHY.caption,
    color: COLORS.mutedText,
    lineHeight: rs.fs(18),
  },
});
