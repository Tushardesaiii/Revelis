import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View, Dimensions } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Reanimated, {
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import TicketCard, { TicketDisplay } from './TicketCard';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// Past this much horizontal travel (or this much flick speed) the card commits
// to leaving instead of springing back.
const SWIPE_DISTANCE = 110;
const SWIPE_VELOCITY = 700;
const FLY_OUT_MS = 220;
// How far a touch may drift and still count as a tap rather than a drag.
const TAP_SLOP = 8;
// Horizontal travel needed before the deck claims the gesture, and the vertical
// travel that hands it back. The deck lives inside a vertical ScrollView, so a
// mostly-vertical drag has to scroll the page rather than peel a ticket off.
const ACTIVATE_X = 12;
const FAIL_Y = 18;
// Each card behind the front one is scaled down by this much. They sit on the
// same centre, so the full-size front card covers them completely.
const DEPTH_SCALE_STEP = 0.05;
const MAX_TILT_DEG = 8;
const SPRING = { damping: 20, stiffness: 220, mass: 0.6 } as const;

function DeckCard({
  ticket,
  depth,
  isFront,
  swipeEnabled,
  width,
  height,
  dragProgress,
  onSwipeComplete,
  onTap,
}: {
  ticket: TicketDisplay;
  depth: number;
  isFront: boolean;
  swipeEnabled: boolean;
  width: number;
  height: number;
  dragProgress: SharedValue<number>;
  onSwipeComplete: () => void;
  onTap: () => void;
}) {
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);

  // The moment this card stops being the front card it has just flown off
  // screen — and it is now the deepest card in the deck, completely covered by
  // the new front card. So snapping it back to centre here is invisible, which
  // is precisely what keeps the deck from flashing the outgoing ticket back
  // into view on advance.
  useEffect(() => {
    if (!isFront) {
      tx.value = 0;
      ty.value = 0;
    }
  }, [isFront, tx, ty]);

  const pan = useMemo(
    () =>
      Gesture.Pan()
        .enabled(isFront && swipeEnabled)
        .activeOffsetX([-ACTIVATE_X, ACTIVATE_X])
        .failOffsetY([-FAIL_Y, FAIL_Y])
        .onUpdate((e) => {
          tx.value = e.translationX;
          ty.value = e.translationY;
          dragProgress.value = Math.min(1, Math.abs(e.translationX) / SWIPE_DISTANCE);
        })
        .onEnd((e) => {
          const leaving =
            Math.abs(e.translationX) > SWIPE_DISTANCE || Math.abs(e.velocityX) > SWIPE_VELOCITY;
          if (leaving) {
            const dir = (e.translationX !== 0 ? e.translationX : e.velocityX) > 0 ? 1 : -1;
            // Carry the flick's vertical momentum so the exit follows the hand.
            ty.value = withTiming(ty.value + e.velocityY * 0.08, { duration: FLY_OUT_MS });
            dragProgress.value = withTiming(1, { duration: FLY_OUT_MS });
            tx.value = withTiming(
              dir * (SCREEN_WIDTH + width),
              { duration: FLY_OUT_MS },
              (finished) => {
                if (finished) runOnJS(onSwipeComplete)();
              },
            );
          } else {
            tx.value = withSpring(0, SPRING);
            ty.value = withSpring(0, SPRING);
            dragProgress.value = withSpring(0, SPRING);
          }
        }),
    [isFront, swipeEnabled, tx, ty, dragProgress, width, onSwipeComplete],
  );

  const tap = useMemo(
    () =>
      Gesture.Tap()
        .maxDistance(TAP_SLOP)
        .onEnd(() => {
          runOnJS(onTap)();
        }),
    [onTap],
  );

  // Pan wins over tap: a travelling finger is a swipe, and only a finger that
  // stays put opens the ticket.
  const gesture = useMemo(() => Gesture.Exclusive(pan, tap), [pan, tap]);

  const cardStyle = useAnimatedStyle(() => {
    if (isFront) {
      const tilt = interpolate(tx.value, [-width, 0, width], [-MAX_TILT_DEG, 0, MAX_TILT_DEG], Extrapolation.CLAMP);
      return {
        transform: [{ translateX: tx.value }, { translateY: ty.value }, { rotate: `${tilt}deg` }, { scale: 1 }],
      };
    }
    // Behind the front card: rise toward full size as the front card clears
    // out, so the next ticket is already at rest by the time it's uncovered.
    const resting = 1 - depth * DEPTH_SCALE_STEP;
    const promoted = 1 - (depth - 1) * DEPTH_SCALE_STEP;
    const scale = interpolate(dragProgress.value, [0, 1], [resting, promoted], Extrapolation.CLAMP);
    return { transform: [{ translateX: 0 }, { translateY: 0 }, { rotate: '0deg' }, { scale }] };
  });

  return (
    <GestureDetector gesture={gesture}>
      <Reanimated.View
        style={[styles.card, { width, height }, cardStyle]}
        pointerEvents={isFront ? 'auto' : 'none'}
      >
        <TicketCard item={ticket} width={width} />
      </Reanimated.View>
    </GestureDetector>
  );
}

export interface TicketDeckProps {
  tickets: TicketDisplay[];
  width: number;
  height: number;
  /** How many cards are kept mounted, front card included. */
  visibleCount?: number;
  onIndexChange?: (index: number) => void;
  onTapCard?: (index: number) => void;
  onSwiped?: () => void;
}

/**
 * Swipeable ticket deck.
 *
 * Runs entirely on the UI thread (Reanimated + gesture-handler): the card
 * tracks the finger without a JS round trip per frame, and no React state
 * changes while a swipe is in flight. This replaced react-native-deck-swiper,
 * which drove its pan with `useNativeDriver: false` AND called setState on
 * every single pan move — a full re-render of the whole deck per touch frame,
 * which is what made this screen crawl.
 *
 * The cards behind the front one are scaled down on a shared centre, so the
 * front ticket's silhouette hides them completely rather than letting their
 * text peek out from underneath the deck.
 */
export default function TicketDeck({
  tickets,
  width,
  height,
  visibleCount = 3,
  onIndexChange,
  onTapCard,
  onSwiped,
}: TicketDeckProps) {
  const [index, setIndex] = useState(0);
  const dragProgress = useSharedValue(0);
  const count = tickets.length;

  // Callbacks are read through refs so a parent re-render can't rebuild the
  // gestures (and interrupt a swipe) just by passing fresh inline closures.
  const cbs = useRef({ onIndexChange, onTapCard, onSwiped });
  useEffect(() => {
    cbs.current = { onIndexChange, onTapCard, onSwiped };
  });

  // A ticket list that shrank underneath us (a booking expiring into Past)
  // must not leave the deck pointing past the end.
  const safeIndex = count > 0 ? index % count : 0;

  useEffect(() => {
    cbs.current.onIndexChange?.(safeIndex);
  }, [safeIndex]);

  // Only reset once the advance has actually rendered. Doing it inside the
  // swipe callback instead would shrink the newly-uncovered card back down for
  // a frame before it becomes the front card.
  useEffect(() => {
    dragProgress.value = 0;
  }, [safeIndex, dragProgress]);

  const handleSwipeComplete = useCallback(() => {
    setIndex((i) => (count > 0 ? (i + 1) % count : 0));
    cbs.current.onSwiped?.();
  }, [count]);

  const handleTap = useCallback(() => {
    cbs.current.onTapCard?.(safeIndex);
  }, [safeIndex]);

  // Deepest first so the front card is last in the tree, and therefore on top.
  const visible = useMemo(() => {
    const depth = Math.min(visibleCount, count);
    return Array.from({ length: depth }, (_, d) => ({
      ticket: tickets[(safeIndex + d) % count],
      depth: d,
    })).reverse();
  }, [tickets, safeIndex, count, visibleCount]);

  if (count === 0) return null;

  return (
    <View style={[styles.deck, { width, height }]}>
      {visible.map(({ ticket, depth }) => (
        <DeckCard
          key={ticket.id}
          ticket={ticket}
          depth={depth}
          isFront={depth === 0}
          swipeEnabled={count > 1}
          width={width}
          height={height}
          dragProgress={dragProgress}
          onSwipeComplete={handleSwipeComplete}
          onTap={handleTap}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  deck: {
    position: 'relative',
  },
  card: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
});
