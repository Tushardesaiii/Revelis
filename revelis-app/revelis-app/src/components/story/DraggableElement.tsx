// Generic pan + pinch + rotate wrapper used for every element the story
// editor drops on the canvas (text, stickers) — mirrors how Instagram/Snapchat
// let you manipulate a layer directly with your fingers instead of sliders.
// A quick tap (not a drag) fires `onTap` instead of moving anything, and
// dragging into the trash zone at the bottom of the canvas deletes it on release.

import React, { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, runOnJS } from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';

export interface ElementTransform {
  x: number;
  y: number;
  rotation: number;
  scale: number;
}

interface DraggableElementProps {
  transform: ElementTransform;
  onChange: (t: ElementTransform) => void;
  onTap?: () => void;
  onDelete?: () => void;
  /** Canvas-space Y above which a drag is considered "over the trash zone". Omit to disable delete-by-drag. */
  trashY?: number;
  onDragStateChange?: (dragging: boolean, overTrash: boolean) => void;
  disabled?: boolean;
  children: React.ReactNode;
}

export default function DraggableElement({
  transform,
  onChange,
  onTap,
  onDelete,
  trashY,
  onDragStateChange,
  disabled,
  children,
}: DraggableElementProps) {
  const translateX = useSharedValue(transform.x);
  const translateY = useSharedValue(transform.y);
  const rotation = useSharedValue(transform.rotation);
  const scale = useSharedValue(transform.scale);

  const startX = useSharedValue(0);
  const startY = useSharedValue(0);
  const startRotation = useSharedValue(0);
  const startScale = useSharedValue(1);
  const wasOverTrash = useSharedValue(false);

  // Only re-seed from props on mount — once mounted, the gesture owns the
  // live position; re-syncing on every parent re-render would fight the drag.
  useEffect(() => {
    translateX.value = transform.x;
    translateY.value = transform.y;
    rotation.value = transform.rotation;
    scale.value = transform.scale;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const commit = () => {
    onChange({ x: translateX.value, y: translateY.value, rotation: rotation.value, scale: scale.value });
  };

  const pan = Gesture.Pan()
    .enabled(!disabled)
    .onStart(() => {
      startX.value = translateX.value;
      startY.value = translateY.value;
      wasOverTrash.value = false;
      if (onDragStateChange) runOnJS(onDragStateChange)(true, false);
    })
    .onUpdate((e) => {
      translateX.value = startX.value + e.translationX;
      translateY.value = startY.value + e.translationY;
      if (trashY !== undefined) {
        const overTrash = translateY.value > trashY;
        if (overTrash !== wasOverTrash.value) {
          wasOverTrash.value = overTrash;
          if (onDragStateChange) runOnJS(onDragStateChange)(true, overTrash);
        }
      }
    })
    .onEnd(() => {
      if (onDragStateChange) runOnJS(onDragStateChange)(false, false);
      if (wasOverTrash.value && onDelete) {
        runOnJS(onDelete)();
      } else {
        runOnJS(commit)();
      }
    });

  const pinch = Gesture.Pinch()
    .enabled(!disabled)
    .onStart(() => {
      startScale.value = scale.value;
    })
    .onUpdate((e) => {
      scale.value = Math.max(0.4, Math.min(4, startScale.value * e.scale));
    })
    .onEnd(() => runOnJS(commit)());

  const rotate = Gesture.Rotation()
    .enabled(!disabled)
    .onStart(() => {
      startRotation.value = rotation.value;
    })
    .onUpdate((e) => {
      rotation.value = startRotation.value + (e.rotation * 180) / Math.PI;
    })
    .onEnd(() => runOnJS(commit)());

  const tap = Gesture.Tap()
    .enabled(!disabled && !!onTap)
    .maxDuration(250)
    .onEnd(() => {
      if (onTap) runOnJS(onTap)();
    });

  const manipulate = Gesture.Simultaneous(pan, pinch, rotate);
  const gesture = onTap ? Gesture.Exclusive(tap, manipulate) : manipulate;

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { rotate: `${rotation.value}deg` },
      { scale: scale.value },
    ],
  }));

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View style={[styles.wrap, animatedStyle]}>{children}</Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
  },
});
