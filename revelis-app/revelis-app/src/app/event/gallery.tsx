import React, { useEffect, useState, useCallback } from 'react';
import { View, ScrollView, Pressable, Image, StyleSheet, Dimensions } from 'react-native';
import { Text } from '@/components/ui/AppText';
import Animated, {
  FadeInDown,
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import * as haptics from '@/lib/haptics';
import { COLORS, GRADIENTS, TYPOGRAPHY, SPACING, RADIUS, EFFECTS } from '@/constants/theme';
import { SCREEN_PADDING } from '@/constants/layout';
import {
  GlassCard,
  SafeAreaWrapper,
  Chip,
  GradientText,
  GlassBackButton,
  GradientButton,
} from '@/components/ui';
import {
  ReveliLogo,
  IconDownload,
  IconShare,
  IconChevronRight,
  IconSearch,
  IconStory,
} from '@/components/icons';
import { galleryService } from '@/services';
import { useAuthStore } from '@/stores/auth.store';
import * as rs from '@/lib/responsive';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const COL_COUNT = 3;
const GAP = 4;
const TILE_SIZE = (SCREEN_WIDTH - SCREEN_PADDING * 2 - GAP * (COL_COUNT - 1)) / COL_COUNT;

const FILTERS = ['Official', 'Friends', 'Me', 'Highlights'] as const;

const FILTER_MAP: Record<string, string> = {
  Official: 'image',
  Friends: 'image',
  Me: 'image',
  Highlights: 'video',
};

export default function GalleryScreen() {
  const router = useRouter();
  const { user } = useAuthStore();
  const [activeFilter, setActiveFilter] = useState<string>('Official');
  const [photos, setPhotos] = useState<Array<{ id: string; url: string; type: string }>>([]);

  const loadPhotos = useCallback(async () => {
    const filter = activeFilter === 'Me' ? 'all' : FILTER_MAP[activeFilter] ?? 'all';
    const data = await galleryService.getEventGallery('e1', filter);
    setPhotos(data);
  }, [activeFilter]);

  useEffect(() => {
    loadPhotos();
  }, [loadPhotos]);

  const handleFilter = (f: string) => {
    haptics.tap();
    setActiveFilter(f);
  };

  return (
    <SafeAreaWrapper>
      <View style={styles.header}>
        <GlassBackButton onPress={() => router.back()} />
        <View style={styles.logoWrap}>
          <ReveliLogo size={rs.ms(28)} />
        </View>
        <View style={styles.headerRight}>
          <Pressable hitSlop={{top: rs.ms(10),bottom: rs.ms(10),left: rs.ms(10),right: rs.ms(10)}} style={[styles.headerIcon,{minWidth: rs.ms(44),minHeight: rs.ms(44),justifyContent:'center',alignItems:'center'}]} accessibilityRole="button" accessibilityLabel="Download photos">
            <IconDownload size={rs.ms(20)} color={COLORS.textPrimary} />
          </Pressable>
          <Pressable hitSlop={{top: rs.ms(10),bottom: rs.ms(10),left: rs.ms(10),right: rs.ms(10)}} accessibilityRole="button" accessibilityLabel="Share gallery" style={{minWidth: rs.ms(44),minHeight: rs.ms(44),justifyContent:'center',alignItems:'center'}}>
            <IconShare size={rs.ms(20)} color={COLORS.textPrimary} />
          </Pressable>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.screenSubtitle}>Memories from</Text>
        <GradientText text="Neon Garba Nights 2025" style={styles.screenTitle} />
        <View style={styles.infoRow}>
          <Text style={styles.infoText}>5 Oct - 13 Oct 2025</Text>
          <View style={styles.infoDot} />
          <Text style={styles.infoText}>GMDC Ground, Ahmedabad</Text>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {FILTERS.map((f) => (
            <View key={f} style={styles.filterChip}>
              <Chip
                label={f}
                isSelected={activeFilter === f}
                onPress={() => handleFilter(f)}
              />
            </View>
          ))}
        </ScrollView>

        <Animated.View entering={FadeInDown.delay(100).duration(400)}>
          <GlassCard borderColors={[...GRADIENTS.aiGlow]} borderRadius={RADIUS.card}>
            <View style={styles.findCard}>
              <View style={styles.findLeft}>
                <View style={styles.aiIcon}>
                  <Text style={styles.aiIconText}>AI</Text>
                </View>
                <View style={styles.findTextWrap}>
                  <Text style={styles.findTitle}>Find my photos</Text>
                  <Text style={styles.findSub}>
                    AI will find your photos from the event
                  </Text>
                </View>
              </View>
              <View style={styles.searchFaceBtn}>
                <GradientButton
                  title="Search my face"
                  size="sm"
                  onPress={() => haptics.tap()}
                  icon={<IconSearch size={rs.ms(14)} color={COLORS.textPrimary} />}
                />
              </View>
            </View>
          </GlassCard>
        </Animated.View>

        <View style={styles.grid}>
          {photos.map((photo, index) => {
            const heights = [TILE_SIZE, TILE_SIZE * 1.3, TILE_SIZE * 0.9, TILE_SIZE * 1.1];
            const h = heights[index % heights.length];
            return (
              <Animated.View
                key={photo.id}
                entering={FadeInDown.delay(80 * (index % 6)).duration(300)}
                style={[styles.tile, { width: TILE_SIZE, height: h }]}
              >
                <Image
                  source={{ uri: photo.url }}
                  style={styles.tileImage}
                  resizeMode="cover"
                />
              </Animated.View>
            );
          })}
        </View>

        <View style={{ marginTop: SPACING.xl }}>
          <GlassCard borderColors={[...GRADIENTS.neonBorder]} borderRadius={RADIUS.card}>
            <Pressable
              style={styles.reelCard}
              onPress={() => haptics.tap()}
              accessibilityRole="button"
              accessibilityLabel="Create Reel"
              accessibilityHint="Auto create a reel from your best moments"
            >
              <View style={styles.reelLeft}>
                <View style={styles.reelIcon}>
                  <IconStory size={rs.ms(20)} color={COLORS.royalPurple} />
                </View>
                <View>
                  <Text style={styles.reelTitle}>Create Reel</Text>
                  <Text style={styles.reelSub}>
                    Auto create a reel from your best moments
                  </Text>
                </View>
              </View>
              <IconChevronRight size={rs.ms(20)} color={COLORS.textSecondary} />
            </Pressable>
          </GlassCard>
        </View>

        <View style={{ height: rs.ms(40) }} />
      </ScrollView>
    </SafeAreaWrapper>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SCREEN_PADDING,
    height: rs.ms(56),
  },
  logoWrap: {
    flex: 1,
    marginLeft: SPACING.md,
  },
  headerRight: {
    flexDirection: 'row',
    gap: SPACING.md,
  },
  headerIcon: {
    marginRight: SPACING.xs,
  },
  scrollContent: {
    paddingHorizontal: SCREEN_PADDING,
    paddingBottom: rs.ms(40),
  },
  screenTitle: {
    ...TYPOGRAPHY.sectionTitle,
    marginTop: SPACING.xs,
  },
  screenSubtitle: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.white,
    marginTop: SPACING.sm,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: SPACING.sm,
    marginBottom: SPACING.lg,
  },
  infoText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
  },
  infoDot: {
    width: rs.ms(3),
    height: rs.ms(3),
    borderRadius: rs.ms(1.5),
    backgroundColor: COLORS.mutedText,
    marginHorizontal: SPACING.sm,
  },
  filterRow: {
    gap: SPACING.sm,
    paddingBottom: SPACING.lg,
  },
  filterChip: {
    marginRight: 0,
  },
  findCard: {
    padding: SPACING.lg,
  },
  findLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  aiIcon: {
    width: rs.ms(36),
    height: rs.ms(36),
    borderRadius: rs.ms(18),
    backgroundColor: `${COLORS.neonPink}26`,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SPACING.md,
  },
  aiIconText: {
    fontSize: rs.fs(12),
    fontWeight: '700',
    color: COLORS.neonPink,
  },
  findTextWrap: {
    flex: 1,
  },
  findTitle: {
    ...TYPOGRAPHY.body,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  findSub: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    marginTop: rs.ms(2),
  },
  searchFaceBtn: {
    alignSelf: 'flex-start',
  },
  searchFaceGrad: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.button,
    gap: SPACING.xs,
  },
  searchFaceText: {
    ...TYPOGRAPHY.caption,
    fontWeight: '600',
    color: COLORS.white,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: GAP,
    marginTop: SPACING.lg,
  },
  tile: {
    borderRadius: RADIUS.card / 2,
    overflow: 'hidden',
  },
  tileImage: {
    width: '100%',
    height: '100%',
  },
  reelCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SPACING.lg,
  },
  reelLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  reelIcon: {
    width: rs.ms(40),
    height: rs.ms(40),
    borderRadius: rs.ms(20),
    backgroundColor: `${COLORS.royalPurple}26`,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SPACING.md,
  },
  reelTitle: {
    ...TYPOGRAPHY.body,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  reelSub: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    marginTop: rs.ms(2),
  },
});
