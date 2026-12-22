import React, { useCallback, useMemo, useState, useEffect, useRef } from 'react';
import { View, Image, Pressable, StyleSheet } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { LinearGradient } from 'expo-linear-gradient';
import { Video, ResizeMode, AVPlaybackStatus } from 'expo-av';
import Svg, { Path } from 'react-native-svg';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Reanimated, {
  cancelAnimation,
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as haptics from '@/lib/haptics';
import { COLORS, TYPOGRAPHY, SPACING } from '@/constants/theme';
import { SCREEN_WIDTH, SCREEN_HEIGHT } from '@/constants/layout';
import { IconCheck, IconClose } from '@/components/icons';
import { useStoriesStore } from '@/stores/stories.store';
import { useEvent } from '@/features/events';
import { TextElementView, StickerElementView } from '@/components/story/StoryElementViews';
import type { StoryMediaType, StoryElement, StoryDrawPath } from '@/types';
import * as rs from '@/lib/responsive';

// Static (non-draggable) rendering of a posted story's text/sticker layers —
// the same visuals the creator arranged in the editor, just fixed in place.
function StoryElementsOverlay({ elements, canvasW, canvasH }: { elements: StoryElement[]; canvasW: number; canvasH: number }) {
  if (canvasW === 0) return null;
  return (
    <>
      {elements.map((el) => (
        <View
          key={el.id}
          style={[
            styles.elementWrap,
            {
              transform: [
                { translateX: el.x * canvasW },
                { translateY: el.y * canvasH },
                { rotate: `${el.rotation}deg` },
                { scale: el.scale },
              ],
            },
          ]}
          pointerEvents="none"
        >
          {el.kind === 'text' ? <TextElementView el={el} /> : <StickerElementView el={el} />}
        </View>
      ))}
    </>
  );
}

function StoryDrawingOverlay({ paths }: { paths: StoryDrawPath[] }) {
  if (paths.length === 0) return null;
  return (
    <Svg width="100%" height="100%" viewBox="0 0 1000 1000" preserveAspectRatio="none" style={StyleSheet.absoluteFill} pointerEvents="none">
      {paths.map((s, i) => (
        <Path key={i} d={s.d} stroke={s.color} strokeWidth={s.strokeWidth} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </Svg>
  );
}

// A story slide's video — plays once, reports live progress back to the
// shared progress bar, and advances to the next slide when it ends. Its own
// playback position drives the bar, so the timeline tracks the real clip
// rather than a fixed timer.
// Uses expo-av (not expo-video) so the viewer keeps working in plain Expo Go.
function StoryVideoSlide({
  uri,
  paused,
  onProgress,
  onEnd,
}: {
  uri: string;
  paused: boolean;
  onProgress: (pct: number) => void;
  onEnd: () => void;
}) {
  const endFired = useRef(false);

  useEffect(() => {
    endFired.current = false;
  }, [uri]);

  const handleStatusUpdate = (status: AVPlaybackStatus) => {
    if (!status.isLoaded) return;
    if (status.durationMillis) {
      onProgress(Math.min(100, (status.positionMillis / status.durationMillis) * 100));
    }
    if (status.didJustFinish && !endFired.current) {
      endFired.current = true;
      onEnd();
    }
  };

  return (
    <Video
      source={{ uri }}
      style={StyleSheet.absoluteFill}
      resizeMode={ResizeMode.COVER}
      // Hold-to-pause freezes the clip, matching the paused progress bar.
      shouldPlay={!paused}
      isMuted={false}
      useNativeControls={false}
      onPlaybackStatusUpdate={handleStatusUpdate}
    />
  );
}

// One timeline segment. Already-watched slides read full, the active one
// tracks `progress` live, and the rest sit empty. Scaling a full-width bar
// (rather than animating its width) keeps the whole thing on the UI thread,
// so the fill advances every frame even while JS is busy loading the media.
function ProgressSegment({
  index,
  currentIndex,
  progress,
}: {
  index: number;
  currentIndex: number;
  progress: SharedValue<number>;
}) {
  const fillStyle = useAnimatedStyle(() => {
    const pct = index < currentIndex ? 1 : index === currentIndex ? progress.value : 0;
    return { transform: [{ scaleX: Math.max(0, Math.min(1, pct)) }] };
  });

  return (
    <View style={styles.progressTrack}>
      <Reanimated.View style={[styles.progressFill, fillStyle]} />
    </View>
  );
}

// Fallback tints, shown behind the media while it loads.
const FALLBACK_TINTS = [COLORS.neonPink, COLORS.royalPurple, COLORS.electricBlue, COLORS.cyanGlow];

// How long an image slide stays up before the timeline fills and advances.
// Video ignores this — its bar tracks real playback length instead.
const STORY_DURATION_MS = 15_000;

// Drag far enough, or flick fast enough, and the story is dismissed.
const DISMISS_DISTANCE = 120;
const DISMISS_VELOCITY = 800;

// Stories live for 24h, so a real relative stamp is always short and useful.
function timeAgo(iso?: string): string {
  if (!iso) return 'now';
  const ms = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(ms) || ms < 0) return 'now';
  const mins = Math.floor(ms / 60_000);
  if (mins < 1) return 'now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

interface Slide {
  id: string;
  mediaUrl?: string;
  mediaType: StoryMediaType;
  userName: string;
  isVerified: boolean;
  isOrganizer: boolean;
  timeAgo: string;
  tint: string;
  views: number;
  /** @deprecated legacy single-text overlay — only used when `elements` is empty */
  text?: string;
  textColor?: string;
  textSize?: number;
  textY?: number;
  filter?: string;
  elements?: StoryElement[];
  drawing?: StoryDrawPath[];
}

const formatCount = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : `${n}`);

export default function EventStoriesScreen() {
  const { eventId } = useLocalSearchParams<{ eventId: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const { approvedStories, markStoryAsSeen } = useStoriesStore();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [canvasSize, setCanvasSize] = useState({ w: 0, h: 0 });
  const { data: ev } = useEvent(eventId);

  const slides = useMemo(() => {
    const evStories = approvedStories.filter((s) => s.eventId === eventId);
    // Every slide is a story someone genuinely uploaded and an organizer
    // approved. Nothing is invented here: an event with no approved stories
    // shows no stories, rather than a slide synthesised from its poster.
    const built: Slide[] = evStories.map((s, i) => ({
      id: s.id,
      mediaUrl: s.mediaUrl,
      mediaType: s.type,
      // The public feed exposes no author identity, so an approved story is
      // attributed to the event that published it.
      userName: ev?.title ?? 'Reveller',
      isVerified: !!ev,
      isOrganizer: !!ev,
      timeAgo: timeAgo(s.createdAt),
      tint: FALLBACK_TINTS[i % FALLBACK_TINTS.length],
      views: s.viewCount,
      text: s.text,
      textColor: s.textColor,
      textSize: s.textSize,
      textY: s.textY,
      filter: s.filter,
      elements: s.elements,
      drawing: s.drawing,
    }));
    return built;
  }, [eventId, ev, approvedStories]);

  const story = slides[currentIndex];

  const goNext = useCallback(() => {
    if (currentIndex < slides.length - 1) {
      haptics.tap();
      setCurrentIndex((i) => i + 1);
    } else {
      router.back();
    }
  }, [currentIndex, slides.length, router]);

  const goPrev = useCallback(() => {
    if (currentIndex > 0) {
      haptics.tap();
      setCurrentIndex((i) => i - 1);
    }
  }, [currentIndex]);

  // 0..1 across the active slide. Driven by Reanimated on the UI thread: the
  // legacy Animated API can't drive this bar, because a JS-driven percentage
  // `width` is a layout prop the New Architecture won't commit per frame, so
  // the timeline sat frozen at zero for the whole slide.
  const progress = useSharedValue(0);
  const [paused, setPaused] = useState(false);

  // Read through a ref so `runProgress` stays stable. Otherwise it changes
  // identity with `goNext` (which tracks slides.length), and a background
  // refetch of the story feed would restart the current slide's timeline.
  const goNextRef = useRef(goNext);
  useEffect(() => {
    goNextRef.current = goNext;
  }, [goNext]);

  // Stable indirection so the UI-thread completion callback below never has to
  // close over a changing `goNext`.
  const finishSlide = useCallback(() => {
    goNextRef.current();
  }, []);

  // Runs the timeline from its current position to the end of the slide. Video
  // slides drive their own bar from real playback, so they're excluded here.
  const runProgress = useCallback(() => {
    cancelAnimation(progress);
    const remaining = (1 - progress.value) * STORY_DURATION_MS;
    progress.value = withTiming(
      1,
      { duration: Math.max(0, remaining), easing: Easing.linear },
      (finished) => {
        // Only a timeline that ran to the end advances; a cancelled one
        // (pause, slide change, dismiss) must not skip the story.
        if (finished) runOnJS(finishSlide)();
      },
    );
  }, [progress, finishSlide]);

  // Restart the timeline whenever the slide changes.
  useEffect(() => {
    if (!story) return;

    markStoryAsSeen(story.id);

    cancelAnimation(progress);
    progress.value = 0;

    // Video drives its own bar from playback position.
    if (story.mediaType === 'video') return;
    // Landed mid-hold: resume() starts it when the finger lifts.
    if (paused) return;

    runProgress();

    return () => cancelAnimation(progress);
    // `paused` is deliberately not a dep: a pause must not restart the slide.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [story?.id, story?.mediaType, markStoryAsSeen, runProgress, progress]);

  // Set once the story is committed to leaving, so late gesture callbacks
  // don't restart anything on the way out.
  const dismissing = useRef(false);

  // Hold-to-pause / release-to-resume, for images. Video pauses via `paused`.
  // Cancelling leaves the shared value where it stopped, so resume() picks the
  // timeline back up mid-slide rather than restarting it.
  const pause = useCallback(() => {
    setPaused(true);
    cancelAnimation(progress);
  }, [progress]);

  const resume = useCallback(() => {
    // Once a dismiss is committed, a finalizing long-press must not restart the
    // timeline on a story that's already sliding away.
    if (dismissing.current) return;
    setPaused(false);
    if (story?.mediaType !== 'video') runProgress();
  }, [story?.mediaType, runProgress]);

  const handleVideoProgress = useCallback(
    (pct: number) => {
      progress.value = pct / 100;
    },
    [progress],
  );

  const handleTap = useCallback(
    (x: number) => {
      if (x < SCREEN_WIDTH * 0.35) goPrev();
      else goNext();
    },
    [goNext, goPrev],
  );

  const dismiss = useCallback(() => {
    dismissing.current = true;
    cancelAnimation(progress);
    router.back();
  }, [router, progress]);

  // --- Gestures (Instagram-style) -----------------------------------------
  // Tap: left/right to step. Long-press: hold to pause. Pan down: drag the
  // story with your finger and release to dismiss — this replaces the old
  // close button entirely.
  const translateY = useSharedValue(0);
  const dragging = useSharedValue(0);

  const tapGesture = useMemo(
    () =>
      Gesture.Tap()
        // A tap that travels is a drag, not a tap — without this, releasing
        // from a swipe would also advance the story.
        .maxDistance(10)
        .onEnd((e) => {
          runOnJS(handleTap)(e.x);
        }),
    [handleTap],
  );

  const longPressGesture = useMemo(
    () =>
      Gesture.LongPress()
        // Long enough that a normal tap still steps the story, short enough
        // that a deliberate hold pauses almost immediately.
        .minDuration(200)
        .onStart(() => {
          runOnJS(pause)();
        })
        .onFinalize(() => {
          runOnJS(resume)();
        }),
    [pause, resume],
  );

  const panGesture = useMemo(
    () =>
      Gesture.Pan()
        // Only claim the gesture once it's clearly a vertical drag, so taps
        // and long-presses still work.
        .activeOffsetY([-20, 20])
        .onStart(() => {
          dragging.value = 1;
          runOnJS(pause)();
        })
        .onUpdate((e) => {
          // Downward only: dragging up shouldn't peel the story off-screen.
          translateY.value = Math.max(0, e.translationY);
        })
        .onEnd((e) => {
          const shouldDismiss = e.translationY > DISMISS_DISTANCE || e.velocityY > DISMISS_VELOCITY;
          if (shouldDismiss) {
            translateY.value = withTiming(SCREEN_HEIGHT, { duration: 180 }, () => {
              runOnJS(dismiss)();
            });
          } else {
            translateY.value = withSpring(0, { damping: 20, stiffness: 200 });
            dragging.value = 0;
            runOnJS(resume)();
          }
        }),
    [dismiss, pause, resume, dragging, translateY],
  );

  // Pan runs *alongside* the press gestures rather than racing them: holding to
  // pause and then dragging down to dismiss has to work, and under Race the
  // long-press would win first and kill the swipe. Tap and long-press remain
  // mutually exclusive — a hold pauses, a quick tap steps.
  const composedGesture = useMemo(
    () => Gesture.Simultaneous(panGesture, Gesture.Exclusive(longPressGesture, tapGesture)),
    [panGesture, longPressGesture, tapGesture],
  );

  // Shrink + round off as it's dragged, so the story reads as a card being
  // flicked away rather than a screen sliding.
  const cardStyle = useAnimatedStyle(() => {
    const progress = Math.min(1, translateY.value / (SCREEN_HEIGHT * 0.5));
    return {
      transform: [{ translateY: translateY.value }, { scale: 1 - progress * 0.15 }],
      borderRadius: dragging.value ? 24 : 0,
    };
  });

  if (!story) {
    return (
      <View style={[styles.root, styles.emptyState]}>
        <Text style={styles.emptyText}>No stories yet</Text>
        <Pressable onPress={() => router.back()} style={styles.closeBtn} hitSlop={8}>
          <IconClose size={rs.ms(20)} color={COLORS.white} />
        </Pressable>
      </View>
    );
  }

  const hasRichElements = !!story.elements && story.elements.length > 0;

  return (
    <GestureDetector gesture={composedGesture}>
      <Reanimated.View
        style={[styles.root, cardStyle]}
        onLayout={(e) => setCanvasSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
        accessibilityLabel={`Story by ${story.userName}. Tap left for previous, tap right for next, hold to pause, swipe down to close.`}
      >
      {/* Story media — photo or video, with a tint behind it while it loads */}
      <View style={[styles.storyBg, { backgroundColor: story.tint }]}>
        {story.mediaUrl && (
          story.mediaType === 'video' ? (
            <StoryVideoSlide
              key={story.id}
              uri={story.mediaUrl}
              paused={paused}
              onProgress={handleVideoProgress}
              onEnd={goNext}
            />
          ) : (
            <Image source={{ uri: story.mediaUrl }} style={StyleSheet.absoluteFill} resizeMode="cover" />
          )
        )}
        {story.filter && (
          <View style={[StyleSheet.absoluteFillObject, { backgroundColor: story.filter }]} pointerEvents="none" />
        )}
        {story.drawing && <StoryDrawingOverlay paths={story.drawing} />}
        <LinearGradient
          colors={['rgba(3,4,6,0.55)', 'transparent', 'transparent', 'rgba(3,4,6,0.85)']}
          locations={[0, 0.22, 0.62, 1]}
          style={StyleSheet.absoluteFill}
        />
      </View>

      {/* Draggable-in-the-editor text/sticker layers, rendered fixed here */}
      {hasRichElements && <StoryElementsOverlay elements={story.elements!} canvasW={canvasSize.w} canvasH={canvasSize.h} />}

      {/* Legacy single-text overlay — only for older stories that predate `elements` */}
      {!hasRichElements && story.text ? (
        <View style={[styles.textOverlayContainer, { top: `${story.textY ?? 50}%` }]} pointerEvents="none">
          <Text style={[styles.overlayText, { color: story.textColor ?? '#fff', fontSize: story.textSize ?? 20 }]}>
            {story.text}
          </Text>
        </View>
      ) : null}

      {/* Top section */}
      <View style={[styles.topSection, { paddingTop: insets.top + SPACING.sm }]} pointerEvents="none">
        {/* Timeline — one segment per story, the active one filling in real time */}
        <View style={styles.progressHeaderRow}>
          <View style={styles.progressRow}>
            {slides.map((s, i) => (
              <ProgressSegment key={s.id} index={i} currentIndex={currentIndex} progress={progress} />
            ))}
          </View>
        </View>

        {/* User info */}
        <View style={styles.userRow}>
          <View style={styles.userInfo}>
            <View style={styles.userNameRow}>
              <Text style={styles.userName}>{story.userName}</Text>
              {story.isVerified && (
                <View style={[styles.verifiedBadge, story.isOrganizer && { backgroundColor: COLORS.success }]}>
                  <IconCheck size={rs.ms(8)} color={COLORS.white} />
                </View>
              )}
            </View>
            <Text style={styles.timeAgo}>
              {story.timeAgo} · {formatCount(story.views)} views
            </Text>
          </View>
        </View>
      </View>

      {/* No event CTA down here on purpose: a story is the moment, not a
          booking funnel. The event is named in the header if you want it. */}
      </Reanimated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.appBlack,
  },
  storyBg: {
    ...StyleSheet.absoluteFillObject,
  },
  emptyState: {
    justifyContent: 'center',
    alignItems: 'center',
    gap: SPACING.lg,
  },
  emptyText: {
    ...TYPOGRAPHY.body,
    color: COLORS.white,
  },
  topSection: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    paddingHorizontal: SPACING.lg,
  },
  progressHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    marginBottom: SPACING.md,
  },
  closeBtn: {
    width: rs.ms(36),
    height: rs.ms(36),
    borderRadius: rs.ms(18),
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  progressRow: {
    flex: 1,
    flexDirection: 'row',
    gap: rs.ms(4),
  },
  progressTrack: {
    flex: 1,
    height: rs.ms(2),
    borderRadius: rs.ms(1),
    backgroundColor: 'rgba(255,255,255,0.2)',
    overflow: 'hidden',
  },
  progressFill: {
    width: '100%',
    height: rs.ms(2),
    borderRadius: rs.ms(1),
    backgroundColor: COLORS.white,
    // Grow from the left edge rather than the centre, so the fill reads as a
    // timeline advancing instead of a bar blooming outwards.
    transformOrigin: 'left',
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  userInfo: {
    flex: 1,
  },
  userNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  userName: {
    ...TYPOGRAPHY.bodySmall,
    fontWeight: '600',
    color: COLORS.white,
  },
  verifiedBadge: {
    width: rs.ms(14),
    height: rs.ms(14),
    borderRadius: rs.ms(7),
    backgroundColor: COLORS.electricBlue,
    justifyContent: 'center',
    alignItems: 'center',
  },
  timeAgo: {
    ...TYPOGRAPHY.label,
    color: 'rgba(255,255,255,0.5)',
  },
  textOverlayContainer: {
    position: 'absolute',
    left: rs.ms(20),
    right: rs.ms(20),
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 5,
  },
  elementWrap: {
    position: 'absolute',
    zIndex: 5,
  },
  overlayText: {
    fontFamily: 'Outfit-Bold',
    textAlign: 'center',
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: rs.ms(-1), height: rs.ms(1) },
    textShadowRadius: 10,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    paddingVertical: rs.ms(6),
    paddingHorizontal: rs.ms(12),
    borderRadius: rs.ms(8),
  },
});
