import React, { useCallback, useEffect, useState } from 'react';
import { View, Pressable, StyleSheet, Dimensions, Keyboard, Platform } from 'react-native';
import { Text } from '@/components/ui/AppText';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  runOnJS,
  Easing,
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS, TYPOGRAPHY, SPACING, RADIUS } from '@/constants/theme';
import * as rs from '@/lib/responsive';

const { height: SCREEN_H } = Dimensions.get('window');
// Plain, non-bouncy motion — a short ease, no spring overshoot. Keeps sheets
// feeling simple/professional instead of springing into place.
const OPEN = { duration: 220, easing: Easing.out(Easing.cubic) } as const;
const CLOSE = { duration: 180, easing: Easing.in(Easing.cubic) } as const;
// Drag distance (px) past which a downward swipe dismisses the sheet.
const DRAG_DISMISS = 120;
// Breathing room kept between the sheet content and the top of the keyboard.
const KEYBOARD_GAP = 12;

interface BottomSheetProps {
  isVisible: boolean;
  onClose: () => void;
  children: React.ReactNode;
  title?: string;
  snapPoints?: number[];
}

const BottomSheet: React.FC<BottomSheetProps> = ({
  isVisible,
  onClose,
  children,
  title,
  snapPoints = [50],
}) => {
  const insets = useSafeAreaInsets();
  // Cap: never taller than the requested snap point.
  const maxHeight = (snapPoints[snapPoints.length - 1] / 100) * SCREEN_H;
  // Comfortable space below the last action + the home indicator.
  const bottomPad = insets.bottom + SPACING.xl;

  // Natural height of the sheet's content; the sheet hugs this instead of
  // stretching to a fixed percentage, so the primary action sits at the bottom.
  const [contentH, setContentH] = useState(0);
  const sheetHeight = contentH > 0 ? Math.min(contentH + bottomPad, maxHeight) : maxHeight;
  // We only slide the sheet up once its real height is known — otherwise it would
  // open at full maxHeight and then visibly shrink to the content (the "jump").
  const ready = contentH > 0;

  const translateY = useSharedValue(SCREEN_H);
  const backdropOpacity = useSharedValue(0);
  const context = useSharedValue(0);
  // How far to lift the sheet so its content clears the software keyboard.
  const keyboardOffset = useSharedValue(0);

  // A closed sheet renders NOTHING. It used to stay mounted and merely sit
  // translated off-screen, which cost real money on two fronts:
  //
  // 1. Correctness. "Hidden" is `translateY === sheetHeight`, so it depends on a
  //    height measured from the content. When content grew AFTER the close
  //    animation had settled (a coin balance finishing loading, a 45-bank list
  //    arriving), sheetHeight grew but translateY didn't — and the sheet peeked
  //    up from the bottom of a screen nobody had opened it on. On checkout that
  //    looked exactly like the coins sheet opening by itself.
  // 2. Cost. Every sheet on a screen mounted its whole tree — card form, bank
  //    list, coins panel — on first render and re-rendered with the screen
  //    forever after, which is what made these feel laggy.
  //
  // `mounted` trails `isVisible`: true immediately on open, false only once the
  // close animation has finished, so the exit still animates.
  const [mounted, setMounted] = useState(isVisible);
  const finishClose = useCallback(() => setMounted(false), []);

  useEffect(() => {
    if (isVisible) setMounted(true);
  }, [isVisible]);

  useEffect(() => {
    if (!mounted) return;
    if (isVisible && ready) {
      // Always start the slide from just below the screen edge. After a close
      // translateY already sits at the old sheetHeight, and on a first open it's
      // a full screen away — snapping first makes every open look identical.
      if (translateY.value > sheetHeight) translateY.value = sheetHeight;
      translateY.value = withTiming(0, OPEN);
      backdropOpacity.value = withTiming(1, { duration: 200 });
    } else if (!isVisible) {
      translateY.value = withTiming(sheetHeight, CLOSE, (done) => {
        if (done) runOnJS(finishClose)();
      });
      backdropOpacity.value = withTiming(0, { duration: 160 });
    }
    // sheetHeight IS a dependency: it's the closed position, so a late content
    // measurement has to re-pin the sheet rather than leave it peeking.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isVisible, ready, mounted, sheetHeight]);

  // Lift the whole sheet above the keyboard while it's open so inputs stay
  // visible. iOS gets the smoother `Will` events with a matching duration.
  useEffect(() => {
    const showEvt = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvt = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const onShow = Keyboard.addListener(showEvt, (e) => {
      const duration = e.duration ?? 220;
      keyboardOffset.value = withTiming(e.endCoordinates.height, { duration });
    });
    const onHide = Keyboard.addListener(hideEvt, (e) => {
      const duration = e.duration ?? 180;
      keyboardOffset.value = withTiming(0, { duration });
    });
    return () => {
      onShow.remove();
      onHide.remove();
    };
  }, []);

  const panGesture = Gesture.Pan()
    .onStart(() => {
      context.value = translateY.value;
    })
    .onUpdate((e) => {
      const next = context.value + e.translationY;
      translateY.value = Math.max(0, next);
    })
    .onEnd((e) => {
      if (e.translationY > DRAG_DISMISS || e.velocityY > 600) {
        translateY.value = withTiming(sheetHeight, CLOSE);
        backdropOpacity.value = withTiming(0, { duration: 160 });
        runOnJS(onClose)();
      } else {
        translateY.value = withTiming(0, OPEN);
      }
    });

  const sheetStyle = useAnimatedStyle(() => {
    // The action already sits `bottomPad` above the sheet bottom, so only lift
    // by the part of the keyboard that would overlap it (plus a small gap).
    const lift = Math.max(0, keyboardOffset.value + KEYBOARD_GAP - bottomPad);
    return { transform: [{ translateY: translateY.value - lift }] };
  });

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.value,
    pointerEvents: backdropOpacity.value > 0 ? 'auto' as const : 'none' as const,
  }));

  // Nothing to draw and nothing to animate — see `mounted` above.
  if (!mounted) return null;

  return (
    <>
      <Animated.View style={[styles.backdrop, backdropStyle]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close bottom sheet"
        />
      </Animated.View>
      <Animated.View
        style={[
          styles.sheet,
          { height: sheetHeight, paddingBottom: bottomPad },
          sheetStyle,
        ]}
      >
        <View
          onLayout={(e) => {
            const h = Math.round(e.nativeEvent.layout.height);
            setContentH((prev) => (prev === h ? prev : h));
          }}
        >
          {/*
            Only the handle/title participate in the pan-to-dismiss gesture —
            wrapping the full sheet (including `content`) in a GestureDetector
            put every tap inside it, including on TextInputs, into RNGH's
            touch arena competing against the native focus-on-tap behavior,
            which intermittently swallowed the tap and left the keyboard
            never opening. Content below is plain, ungestured Views.
          */}
          <GestureDetector gesture={panGesture}>
            <View>
              <View style={styles.handleBar} accessible accessibilityLabel="Drag handle" accessibilityHint="Swipe down to close" />
              {title && <Text style={styles.title} accessibilityRole="header">{title}</Text>}
            </View>
          </GestureDetector>
          <View style={styles.content}>{children}</View>
        </View>
      </Animated.View>
    </>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    zIndex: 100,
  },
  sheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: COLORS.deepSurface,
    borderTopLeftRadius: RADIUS.sheet,
    borderTopRightRadius: RADIUS.sheet,
    paddingHorizontal: SPACING.xl,
    zIndex: 101,
  },
  handleBar: {
    width: rs.ms(40),
    height: rs.ms(4),
    borderRadius: rs.ms(2),
    backgroundColor: COLORS.brightStroke,
    alignSelf: 'center',
    marginTop: SPACING.md,
    marginBottom: SPACING.lg,
  },
  title: {
    ...TYPOGRAPHY.title,
    color: COLORS.textPrimary,
    marginBottom: SPACING.lg,
  },
  content: {
    // Natural height (not flex-filled) so the sheet hugs its content and we can
    // measure it to size the sheet.
    width: '100%',
  },
});

export default BottomSheet;
