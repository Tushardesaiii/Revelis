// Full-screen, Instagram-style story editor: draggable/pinchable/rotatable
// text and stickers directly on the media, freehand drawing, a filter
// carousel, and a "share to story" bottom sheet — replaces the old
// scroll-down form of sliders and static preset chips.

import React, { useRef, useState } from 'react';
import { View, Pressable, StyleSheet, Image, Dimensions, Alert } from 'react-native';
import { Text, TextInput } from '@/components/ui/AppText';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Video, ResizeMode } from 'expo-av';
import { captureRef } from 'react-native-view-shot';
import Svg, { Path } from 'react-native-svg';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { FadeIn, FadeOut, runOnJS } from 'react-native-reanimated';
import * as haptics from '@/lib/haptics';
import {
  X,
  Type,
  Pencil,
  Smile,
  Check,
  Trash2,
  Undo2,
  AlignHorizontalJustifyStart,
  AlignHorizontalJustifyCenter,
  AlignHorizontalJustifyEnd,
  Send,
} from 'lucide-react-native';
import { COLORS, SPACING, FONTS } from '@/constants/theme';
import { BottomSheet, GradientButton } from '@/components/ui';
import DraggableElement from './DraggableElement';
import { TextElementView, StickerElementView } from './StoryElementViews';
import type { CapturedMedia } from './StoryCamera';
import type { StoryElement, StoryTextElement, StoryStickerElement, StoryDrawPath, Event } from '@/types';
import * as rs from '@/lib/responsive';

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window');

const TEXT_COLORS = ['#FFFFFF', '#000000', '#FF4FA3', '#A35CFF', '#4B54FF', '#00F0FF', '#FFD700', '#FF3B5F', '#32E875'];
const FONT_WEIGHTS: Array<'400' | '500' | '600'> = ['400', '500', '600'];
const ALIGN_CYCLE: Array<'left' | 'center' | 'right'> = ['left', 'center', 'right'];
const BG_CYCLE: Array<'none' | 'pill' | 'solid'> = ['none', 'pill', 'solid'];
const BRUSH_SIZES = [
  { label: 'S', px: 6 },
  { label: 'M', px: 12 },
  { label: 'L', px: 20 },
];
const STICKERS = ['🎉', '🎊', '🎶', '🔥', '💃', '🕺', '🎤', '🍾', '✨', '❤️', '😍', '🙌', '👏', '🎧', '🥳', '🎇', '🌟', '💥', '🎵', '🍹', '🥂', '😎', '🤩', '🎈'];
const FILTERS = [
  { name: 'None', tint: 'transparent' },
  { name: 'Cool Cyan', tint: 'rgba(0, 240, 255, 0.15)' },
  { name: 'Warm Gold', tint: 'rgba(255, 180, 0, 0.15)' },
  { name: 'Neon Glow', tint: 'rgba(255, 79, 163, 0.2)' },
  { name: 'Sepia', tint: 'rgba(112, 66, 20, 0.25)' },
];

const genId = () => `el_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

// Elements are persisted with relative (0-1 of canvas width/height) x/y so a
// story lands in the same spot on a viewer's device regardless of screen
// size — only converted to/from live canvas pixels at the gesture boundary.
const toPx = (rel: { x: number; y: number; rotation: number; scale: number }, w: number, h: number) => ({
  x: rel.x * w,
  y: rel.y * h,
  rotation: rel.rotation,
  scale: rel.scale,
});
const toRel = (px: { x: number; y: number; rotation: number; scale: number }, w: number, h: number) => ({
  x: w > 0 ? px.x / w : 0,
  y: h > 0 ? px.y / h : 0,
  rotation: px.rotation,
  scale: px.scale,
});

// Light freehand smoothing — quadratic-curve through consecutive midpoints,
// the standard trick for turning raw touch samples into a non-jagged line.
function pointsToSmoothPath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return '';
  if (points.length < 3) {
    const p0 = points[0];
    const pN = points[points.length - 1] ?? p0;
    return `M ${p0.x.toFixed(1)} ${p0.y.toFixed(1)} L ${pN.x.toFixed(1)} ${pN.y.toFixed(1)}`;
  }
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 1; i < points.length - 1; i++) {
    const midX = (points[i].x + points[i + 1].x) / 2;
    const midY = (points[i].y + points[i + 1].y) / 2;
    d += ` Q ${points[i].x.toFixed(1)} ${points[i].y.toFixed(1)} ${midX.toFixed(1)} ${midY.toFixed(1)}`;
  }
  return d;
}

type Tool = 'none' | 'text' | 'draw' | 'sticker';

export interface StoryPostPayload {
  elements: StoryElement[];
  drawing: StoryDrawPath[];
  filter: string;
  /**
   * The canvas flattened to a single JPEG — media with the filter, drawing and
   * every text/sticker layer burned in. Set for image stories only: a video
   * can't be re-encoded on-device in Expo Go, so its layers travel as data in
   * `elements`/`drawing` and get re-rendered over playback instead.
   *
   * Flattening is what makes the organizer's review honest — what they approve
   * in the dashboard is byte-for-byte what viewers see.
   */
  flattenedUri?: string;
}

interface StoryEditorProps {
  media: CapturedMedia;
  purchasedEvents: Event[];
  selectedEventId: string;
  onSelectEvent: (id: string) => void;
  onRetake: () => void;
  onPost: (payload: StoryPostPayload) => void;
  posting?: boolean;
}

export default function StoryEditor({
  media,
  purchasedEvents,
  selectedEventId,
  onSelectEvent,
  onRetake,
  onPost,
  posting,
}: StoryEditorProps) {
  const insets = useSafeAreaInsets();

  const [elements, setElements] = useState<StoryElement[]>([]);
  const [drawing, setDrawing] = useState<StoryDrawPath[]>([]);
  const [activeTool, setActiveTool] = useState<Tool>('none');
  const [canvasSize, setCanvasSize] = useState({ w: 0, h: 0 });
  const [isDraggingAny, setIsDraggingAny] = useState(false);
  const [overTrash, setOverTrash] = useState(false);
  const [filterIdx, setFilterIdx] = useState(0);
  const [drawColorIdx, setDrawColorIdx] = useState(0);
  const [brushIdx, setBrushIdx] = useState(1);
  // The frame we flatten on post — media + filter + drawing + layers, nothing else.
  const canvasRef = useRef<View>(null);
  const [liveStrokePoints, setLiveStrokePoints] = useState<{ x: number; y: number }[]>([]);
  const [showPostSheet, setShowPostSheet] = useState(false);
  const [isEventDropdownOpen, setIsEventDropdownOpen] = useState(false);

  // Text composer draft state
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [draftText, setDraftText] = useState('');
  const [draftColorIdx, setDraftColorIdx] = useState(0);
  const [draftWeightIdx, setDraftWeightIdx] = useState(2);
  const [draftAlignIdx, setDraftAlignIdx] = useState(1);
  const [draftBgIdx, setDraftBgIdx] = useState(0);

  const drawPointsRef = useRef<{ x: number; y: number }[]>([]);
  const lastDrawPointRef = useRef<{ x: number; y: number } | null>(null);

  const selectedEvent = purchasedEvents.find((e) => e.id === selectedEventId);
  const trashY = canvasSize.h > 0 ? canvasSize.h - 150 : undefined;

  const tap = () => haptics.tap();

  // ---- Text tool ---------------------------------------------------------

  const openNewText = () => {
    tap();
    setEditingTextId('__new__');
    setDraftText('');
    setDraftColorIdx(0);
    setDraftWeightIdx(2);
    setDraftAlignIdx(1);
    setDraftBgIdx(0);
    setActiveTool('text');
  };

  const openEditText = (el: StoryTextElement) => {
    tap();
    setEditingTextId(el.id);
    setDraftText(el.text);
    setDraftColorIdx(Math.max(0, TEXT_COLORS.indexOf(el.color)));
    setDraftWeightIdx(FONT_WEIGHTS.indexOf(el.fontWeight));
    setDraftAlignIdx(ALIGN_CYCLE.indexOf(el.align));
    setDraftBgIdx(BG_CYCLE.indexOf(el.background));
    setActiveTool('text');
  };

  const closeTextComposer = (commit: boolean) => {
    if (commit && draftText.trim().length > 0) {
      if (editingTextId === '__new__') {
        const w = canvasSize.w || SCREEN_W;
        const h = canvasSize.h || SCREEN_H;
        const pos = toRel({ x: w / 2 - 90, y: h / 2 - 20, rotation: 0, scale: 1 }, w, h);
        const newEl: StoryTextElement = {
          id: genId(),
          kind: 'text',
          text: draftText.trim(),
          ...pos,
          color: TEXT_COLORS[draftColorIdx],
          fontWeight: FONT_WEIGHTS[draftWeightIdx],
          align: ALIGN_CYCLE[draftAlignIdx],
          background: BG_CYCLE[draftBgIdx],
        };
        setElements((prev) => [...prev, newEl]);
      } else if (editingTextId) {
        setElements((prev) =>
          prev.map((el) =>
            el.id === editingTextId && el.kind === 'text'
              ? {
                  ...el,
                  text: draftText.trim(),
                  color: TEXT_COLORS[draftColorIdx],
                  fontWeight: FONT_WEIGHTS[draftWeightIdx],
                  align: ALIGN_CYCLE[draftAlignIdx],
                  background: BG_CYCLE[draftBgIdx],
                }
              : el,
          ),
        );
      }
    } else if (!commit && editingTextId && editingTextId !== '__new__') {
      // Cancelled while editing existing text with nothing typed — leave as-is (no delete on cancel).
    } else if (commit && draftText.trim().length === 0 && editingTextId && editingTextId !== '__new__') {
      // Cleared all text on an existing element — remove it, matching IG behaviour.
      setElements((prev) => prev.filter((el) => el.id !== editingTextId));
    }
    setEditingTextId(null);
    setActiveTool('none');
  };

  // ---- Sticker tool -------------------------------------------------------

  const addSticker = (emoji: string) => {
    haptics.tap();
    const w = canvasSize.w || SCREEN_W;
    const h = canvasSize.h || SCREEN_H;
    const pos = toRel({ x: w / 2 - 24, y: h / 2 - 24, rotation: 0, scale: 1 }, w, h);
    const newEl: StoryStickerElement = {
      id: genId(),
      kind: 'sticker',
      emoji,
      ...pos,
    };
    setElements((prev) => [...prev, newEl]);
    setActiveTool('none');
  };

  // ---- Draw tool ----------------------------------------------------------

  const appendDrawPoint = (x: number, y: number) => {
    const last = lastDrawPointRef.current;
    if (last && Math.hypot(x - last.x, y - last.y) < 3) return;
    lastDrawPointRef.current = { x, y };
    drawPointsRef.current = [...drawPointsRef.current, { x, y }];
    setLiveStrokePoints(drawPointsRef.current);
  };

  const finishDrawStroke = () => {
    const pts = drawPointsRef.current;
    if (pts.length > 1 && canvasSize.w > 0 && canvasSize.h > 0) {
      const normalized = pts.map((p) => ({ x: (p.x / canvasSize.w) * 1000, y: (p.y / canvasSize.h) * 1000 }));
      const d = pointsToSmoothPath(normalized);
      const strokeWidth = (BRUSH_SIZES[brushIdx].px / canvasSize.w) * 1000;
      setDrawing((prev) => [...prev, { d, color: TEXT_COLORS[drawColorIdx], strokeWidth }]);
    }
    drawPointsRef.current = [];
    lastDrawPointRef.current = null;
    setLiveStrokePoints([]);
  };

  const drawGesture = Gesture.Pan()
    .enabled(activeTool === 'draw')
    .onStart((e) => {
      runOnJS(appendDrawPoint)(e.x, e.y);
    })
    .onUpdate((e) => {
      runOnJS(appendDrawPoint)(e.x, e.y);
    })
    .onEnd(() => {
      runOnJS(finishDrawStroke)();
    });

  const undoLastStroke = () => {
    haptics.tap();
    setDrawing((prev) => prev.slice(0, -1));
  };

  // ---- Shared element manipulation -----------------------------------------

  const updateTransform = (id: string, pxTransform: { x: number; y: number; rotation: number; scale: number }) => {
    const rel = toRel(pxTransform, canvasSize.w, canvasSize.h);
    setElements((prev) => prev.map((el) => (el.id === id ? { ...el, ...rel } : el)));
  };

  const deleteElement = (id: string) => {
    haptics.warning();
    setElements((prev) => prev.filter((el) => el.id !== id));
  };

  const handleDragState = (dragging: boolean, over: boolean) => {
    setIsDraggingAny(dragging);
    setOverTrash(over);
  };

  const handlePost = async () => {
    if (!selectedEventId || posting) return;

    const payload: StoryPostPayload = {
      elements,
      drawing,
      filter: FILTERS[filterIdx].tint,
    };

    if (media.type === 'image') {
      try {
        // Burn the overlays into the pixels. Capturing the canvas view is the
        // only way to do this in Expo Go — there's no image compositor.
        payload.flattenedUri = await captureRef(canvasRef, {
          format: 'jpg',
          quality: 0.9,
        });
      } catch {
        // Rather than silently posting a bare photo without the user's edits,
        // stop and let them retry — a story that loses its text isn't the story
        // they wrote.
        Alert.alert('Could not prepare your story', 'Something went wrong applying your edits. Please try again.');
        return;
      }
    }

    onPost(payload);
  };

  const idle = activeTool === 'none';

  return (
    <View style={styles.root}>
      {/* Canvas — media + drawing + draggable elements */}
      <View
        ref={canvasRef}
        collapsable={false}
        style={StyleSheet.absoluteFill}
        onLayout={(e) => setCanvasSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      >
        {media.type === 'video' ? (
          <Video
            source={{ uri: media.uri }}
            style={StyleSheet.absoluteFill}
            resizeMode={ResizeMode.COVER}
            shouldPlay
            isLooping
            isMuted
            useNativeControls={false}
          />
        ) : (
          <Image source={{ uri: media.uri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
        )}

        <View style={[StyleSheet.absoluteFillObject, { backgroundColor: FILTERS[filterIdx].tint }]} pointerEvents="none" />

        {/* Committed drawing strokes (resolution-independent 0-1000 viewBox) */}
        {drawing.length > 0 && (
          <Svg width="100%" height="100%" viewBox="0 0 1000 1000" preserveAspectRatio="none" style={StyleSheet.absoluteFill} pointerEvents="none">
            {drawing.map((s, i) => (
              <Path key={i} d={s.d} stroke={s.color} strokeWidth={s.strokeWidth} fill="none" strokeLinecap="round" strokeLinejoin="round" />
            ))}
          </Svg>
        )}

        {/* Live in-progress stroke, in raw canvas-pixel space for zero-lag tracking */}
        {activeTool === 'draw' && liveStrokePoints.length > 0 && canvasSize.w > 0 && (
          <Svg width="100%" height="100%" viewBox={`0 0 ${canvasSize.w} ${canvasSize.h}`} style={StyleSheet.absoluteFill} pointerEvents="none">
            <Path
              d={pointsToSmoothPath(liveStrokePoints)}
              stroke={TEXT_COLORS[drawColorIdx]}
              strokeWidth={BRUSH_SIZES[brushIdx].px}
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        )}

        {/* Draggable text/sticker layers */}
        {canvasSize.w > 0 &&
          elements.map((el) => (
            <DraggableElement
              key={el.id}
              transform={toPx({ x: el.x, y: el.y, rotation: el.rotation, scale: el.scale }, canvasSize.w, canvasSize.h)}
              onChange={(t) => updateTransform(el.id, t)}
              onTap={el.kind === 'text' ? () => openEditText(el) : undefined}
              onDelete={() => deleteElement(el.id)}
              trashY={trashY}
              onDragStateChange={handleDragState}
              disabled={!idle}
            >
              {el.kind === 'text' ? <TextElementView el={el} /> : <StickerElementView el={el} />}
            </DraggableElement>
          ))}

        {/* Full-canvas draw capture surface — only mounted while the pen tool is active */}
        {activeTool === 'draw' && (
          <GestureDetector gesture={drawGesture}>
            <Animated.View style={StyleSheet.absoluteFill} />
          </GestureDetector>
        )}
      </View>

      {/* Trash zone */}
      {isDraggingAny && (
        <Animated.View entering={FadeIn.duration(150)} exiting={FadeOut.duration(150)} style={[styles.trashZone, overTrash && styles.trashZoneActive]}>
          <Trash2 size={rs.ms(22)} color={COLORS.white} />
        </Animated.View>
      )}

      {/* Top bar — hidden while a tool is active (its own bar takes over) */}
      {idle && (
        <View style={[styles.topBar, { top: insets.top + SPACING.sm }]}>
          <Pressable style={styles.iconBtn} onPress={onRetake} accessibilityRole="button" accessibilityLabel="Retake">
            <X size={rs.ms(20)} color={COLORS.white} />
          </Pressable>
          <View style={styles.toolRow}>
            <Pressable style={styles.iconBtn} onPress={openNewText} accessibilityRole="button" accessibilityLabel="Add text">
              <Type size={rs.ms(20)} color={COLORS.white} />
            </Pressable>
            <Pressable style={styles.iconBtn} onPress={() => { tap(); setActiveTool('draw'); }} accessibilityRole="button" accessibilityLabel="Draw">
              <Pencil size={rs.ms(20)} color={COLORS.white} />
            </Pressable>
            <Pressable style={styles.iconBtn} onPress={() => { tap(); setActiveTool('sticker'); }} accessibilityRole="button" accessibilityLabel="Add sticker">
              <Smile size={rs.ms(20)} color={COLORS.white} />
            </Pressable>
          </View>
        </View>
      )}

      {/* Draw toolbar */}
      {activeTool === 'draw' && (
        <Animated.View entering={FadeIn.duration(180)} style={[styles.drawBar, { top: insets.top + SPACING.sm }]}>
          <Pressable style={styles.iconBtn} onPress={() => setActiveTool('none')} accessibilityRole="button" accessibilityLabel="Done drawing">
            <Check size={rs.ms(20)} color={COLORS.white} />
          </Pressable>
          <View style={styles.brushRow}>
            {BRUSH_SIZES.map((b, i) => (
              <Pressable key={b.label} onPress={() => setBrushIdx(i)} style={[styles.brushDotWrap, brushIdx === i && styles.brushDotWrapActive]}>
                <View style={{ width: b.px, height: b.px, borderRadius: b.px / 2, backgroundColor: COLORS.white }} />
              </Pressable>
            ))}
          </View>
          <Pressable style={styles.iconBtn} onPress={undoLastStroke} disabled={drawing.length === 0} accessibilityRole="button" accessibilityLabel="Undo last stroke">
            <Undo2 size={rs.ms(20)} color={drawing.length === 0 ? 'rgba(255,255,255,0.3)' : COLORS.white} />
          </Pressable>
        </Animated.View>
      )}
      {activeTool === 'draw' && (
        <Animated.View entering={FadeIn.duration(180)} style={[styles.drawColorRow, { bottom: insets.bottom + SPACING.xxl }]}>
          {TEXT_COLORS.map((c, i) => (
            <Pressable
              key={c}
              onPress={() => setDrawColorIdx(i)}
              style={[styles.colorDot, { backgroundColor: c }, drawColorIdx === i && styles.colorDotActive]}
            />
          ))}
        </Animated.View>
      )}

      {/* Text composer overlay */}
      {activeTool === 'text' && editingTextId && (
        <Animated.View entering={FadeIn.duration(150)} exiting={FadeOut.duration(120)} style={styles.composerOverlay}>
          <View style={[styles.composerTopBar, { top: insets.top + SPACING.sm }]}>
            <Pressable style={styles.iconBtn} onPress={() => closeTextComposer(false)} accessibilityRole="button" accessibilityLabel="Cancel">
              <X size={rs.ms(20)} color={COLORS.white} />
            </Pressable>
            <View style={styles.toolRow}>
              <Pressable style={styles.iconBtn} onPress={() => setDraftWeightIdx((i) => (i + 1) % FONT_WEIGHTS.length)} accessibilityRole="button" accessibilityLabel="Change font weight">
                <Text style={styles.weightGlyph}>Aa</Text>
              </Pressable>
              <Pressable style={styles.iconBtn} onPress={() => setDraftAlignIdx((i) => (i + 1) % ALIGN_CYCLE.length)} accessibilityRole="button" accessibilityLabel="Change alignment">
                {draftAlignIdx === 0 ? (
                  <AlignHorizontalJustifyStart size={rs.ms(20)} color={COLORS.white} />
                ) : draftAlignIdx === 1 ? (
                  <AlignHorizontalJustifyCenter size={rs.ms(20)} color={COLORS.white} />
                ) : (
                  <AlignHorizontalJustifyEnd size={rs.ms(20)} color={COLORS.white} />
                )}
              </Pressable>
              <Pressable style={styles.iconBtn} onPress={() => setDraftBgIdx((i) => (i + 1) % BG_CYCLE.length)} accessibilityRole="button" accessibilityLabel="Change text background">
                <View
                  style={[
                    styles.bgSwatch,
                    draftBgIdx === 1 && { backgroundColor: 'rgba(255,255,255,0.35)' },
                    draftBgIdx === 2 && { backgroundColor: COLORS.white },
                  ]}
                />
              </Pressable>
            </View>
            <Pressable style={styles.iconBtn} onPress={() => closeTextComposer(true)} accessibilityRole="button" accessibilityLabel="Done">
              <Check size={rs.ms(20)} color={COLORS.white} />
            </Pressable>
          </View>

          <View style={styles.composerCenter} pointerEvents="box-none">
            <TextInput
              autoFocus
              multiline
              value={draftText}
              onChangeText={setDraftText}
              placeholder="Type something…"
              placeholderTextColor="rgba(255,255,255,0.4)"
              maxLength={140}
              style={[
                styles.composerInput,
                {
                  color: TEXT_COLORS[draftColorIdx],
                  textAlign: ALIGN_CYCLE[draftAlignIdx],
                  fontFamily: draftWeightIdx === 2 ? FONTS.semiBold : draftWeightIdx === 1 ? FONTS.medium : FONTS.regular,
                },
                draftBgIdx === 1 && styles.composerInputPillBg,
                draftBgIdx === 2 && { backgroundColor: TEXT_COLORS[draftColorIdx] },
              ]}
            />
          </View>

          <View style={[styles.composerColorRow, { bottom: insets.bottom + SPACING.xxl }]}>
            {TEXT_COLORS.map((c, i) => (
              <Pressable
                key={c}
                onPress={() => setDraftColorIdx(i)}
                style={[styles.colorDot, { backgroundColor: c }, draftColorIdx === i && styles.colorDotActive]}
              />
            ))}
          </View>
        </Animated.View>
      )}

      {/* Sticker picker sheet */}
      <BottomSheet isVisible={activeTool === 'sticker'} onClose={() => setActiveTool('none')} title="Stickers" snapPoints={[48]}>
        <View style={styles.stickerGrid}>
          {STICKERS.map((s) => (
            <Pressable key={s} style={styles.stickerCell} onPress={() => addSticker(s)} accessibilityRole="button" accessibilityLabel={`Add ${s} sticker`}>
              <Text style={styles.stickerGlyph}>{s}</Text>
            </Pressable>
          ))}
        </View>
      </BottomSheet>

      {/* Idle bottom chrome — filter carousel + post button */}
      {idle && (
        <View style={[styles.bottomChrome, { paddingBottom: insets.bottom + SPACING.md }]}>
          <View style={styles.filterRow}>
            {FILTERS.map((f, i) => (
              <Pressable key={f.name} onPress={() => setFilterIdx(i)} style={styles.filterChip}>
                <View style={[styles.filterSwatch, { backgroundColor: f.tint === 'transparent' ? 'rgba(255,255,255,0.15)' : f.tint }, filterIdx === i && styles.filterSwatchActive]} />
                <Text style={[styles.filterLabel, filterIdx === i && styles.filterLabelActive]}>{f.name}</Text>
              </Pressable>
            ))}
          </View>

          <Pressable style={styles.postBtn} onPress={() => setShowPostSheet(true)} accessibilityRole="button" accessibilityLabel="Share to story">
            <Text style={styles.postBtnText}>Your Story</Text>
            <View style={styles.postBtnIcon}>
              <Send size={rs.ms(16)} color={COLORS.appBlack} />
            </View>
          </Pressable>
        </View>
      )}

      {/* Share sheet — event context this app needs that Instagram doesn't */}
      <BottomSheet isVisible={showPostSheet} onClose={() => setShowPostSheet(false)} title="Share to Story" snapPoints={[46]}>
        <Text style={styles.shareLabel}>Which event is this for?</Text>
        <Pressable style={styles.dropdownButton} onPress={() => setIsEventDropdownOpen((v) => !v)}>
          <Text style={styles.dropdownButtonText} numberOfLines={1}>
            {selectedEvent ? selectedEvent.title : 'Select an event'}
          </Text>
          <Text style={styles.dropdownIcon}>{isEventDropdownOpen ? '▲' : '▼'}</Text>
        </Pressable>
        {isEventDropdownOpen && (
          <View style={styles.dropdownList}>
            {purchasedEvents.map((ev) => (
              <Pressable
                key={ev.id}
                style={[styles.dropdownItem, ev.id === selectedEventId && styles.dropdownItemActive]}
                onPress={() => {
                  onSelectEvent(ev.id);
                  setIsEventDropdownOpen(false);
                }}
              >
                <Text style={[styles.dropdownItemText, ev.id === selectedEventId && styles.dropdownItemTextActive]}>{ev.title}</Text>
              </Pressable>
            ))}
          </View>
        )}
        <View style={{ marginTop: SPACING.lg }}>
          <GradientButton
            title={posting ? 'Sharing…' : 'Share to Story'}
            onPress={handlePost}
            size="lg"
            fullWidth
            holo
            shimmer
            loading={posting}
            disabled={posting || !selectedEventId}
          />
        </View>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.appBlack,
  },
  topBar: {
    position: 'absolute',
    left: SPACING.lg,
    right: SPACING.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  toolRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  iconBtn: {
    width: rs.ms(40),
    height: rs.ms(40),
    borderRadius: rs.ms(20),
    backgroundColor: 'rgba(0,0,0,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  trashZone: {
    position: 'absolute',
    bottom: rs.ms(90),
    alignSelf: 'center',
    width: rs.ms(56),
    height: rs.ms(56),
    borderRadius: rs.ms(28),
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.25)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 20,
  },
  trashZoneActive: {
    backgroundColor: COLORS.danger,
    borderColor: COLORS.danger,
    transform: [{ scale: 1.15 }],
  },
  drawBar: {
    position: 'absolute',
    left: SPACING.lg,
    right: SPACING.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brushRow: {
    flexDirection: 'row',
    gap: SPACING.md,
    backgroundColor: 'rgba(0,0,0,0.4)',
    borderRadius: rs.ms(999),
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
  },
  brushDotWrap: {
    width: rs.ms(24),
    height: rs.ms(24),
    borderRadius: rs.ms(12),
    alignItems: 'center',
    justifyContent: 'center',
  },
  brushDotWrapActive: {
    backgroundColor: 'rgba(255,255,255,0.25)',
  },
  drawColorRow: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: SPACING.sm,
    paddingHorizontal: SPACING.xl,
  },
  colorDot: {
    width: rs.ms(26),
    height: rs.ms(26),
    borderRadius: rs.ms(13),
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.25)',
  },
  colorDotActive: {
    borderColor: COLORS.white,
    transform: [{ scale: 1.2 }],
  },
  composerOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.45)',
    zIndex: 30,
  },
  composerTopBar: {
    position: 'absolute',
    left: SPACING.lg,
    right: SPACING.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  weightGlyph: {
    fontFamily: FONTS.semiBold,
    fontSize: rs.fs(16),
    color: COLORS.white,
  },
  bgSwatch: {
    width: rs.ms(18),
    height: rs.ms(18),
    borderRadius: rs.ms(4),
    borderWidth: 1.5,
    borderColor: COLORS.white,
  },
  composerCenter: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: SPACING.xl,
  },
  composerInput: {
    fontSize: rs.fs(26),
    lineHeight: rs.fs(34),
    minHeight: rs.ms(40),
  },
  composerInputPillBg: {
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderRadius: rs.ms(12),
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
  },
  composerColorRow: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: SPACING.sm,
    paddingHorizontal: SPACING.xl,
  },
  stickerGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  stickerCell: {
    width: rs.ms(56),
    height: rs.ms(56),
    borderRadius: rs.ms(14),
    backgroundColor: COLORS.glassCard,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stickerGlyph: {
    fontSize: rs.fs(28),
  },
  bottomChrome: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    gap: SPACING.md,
  },
  filterRow: {
    flexDirection: 'row',
    gap: SPACING.md,
    paddingHorizontal: SPACING.lg,
  },
  filterChip: {
    alignItems: 'center',
    gap: rs.ms(4),
  },
  filterSwatch: {
    width: rs.ms(36),
    height: rs.ms(36),
    borderRadius: rs.ms(18),
    borderWidth: 2,
    borderColor: 'transparent',
  },
  filterSwatchActive: {
    borderColor: COLORS.white,
  },
  filterLabel: {
    fontFamily: FONTS.medium,
    fontSize: rs.fs(10),
    color: 'rgba(255,255,255,0.6)',
  },
  filterLabelActive: {
    color: COLORS.white,
  },
  postBtn: {
    alignSelf: 'flex-end',
    marginRight: SPACING.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: rs.ms(999),
    paddingLeft: SPACING.lg,
    paddingRight: rs.ms(6),
    paddingVertical: rs.ms(6),
  },
  postBtnText: {
    fontFamily: FONTS.semiBold,
    fontSize: rs.fs(14),
    color: COLORS.white,
  },
  postBtnIcon: {
    width: rs.ms(32),
    height: rs.ms(32),
    borderRadius: rs.ms(16),
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shareLabel: {
    fontFamily: FONTS.medium,
    fontSize: rs.fs(14),
    color: COLORS.textSecondary,
    marginBottom: SPACING.sm,
  },
  dropdownButton: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#1E1E2E',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    borderRadius: rs.ms(12),
    height: rs.ms(48),
    paddingHorizontal: rs.ms(16),
  },
  dropdownButtonText: {
    fontFamily: FONTS.medium,
    fontSize: rs.fs(15),
    color: COLORS.textPrimary,
  },
  dropdownIcon: {
    color: COLORS.textSecondary,
    fontSize: rs.fs(12),
  },
  dropdownList: {
    backgroundColor: '#1E1E2E',
    borderRadius: rs.ms(12),
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    overflow: 'hidden',
    marginTop: SPACING.sm,
  },
  dropdownItem: {
    paddingVertical: rs.ms(14),
    paddingHorizontal: rs.ms(16),
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.04)',
  },
  dropdownItemActive: {
    backgroundColor: 'rgba(255,79,163,0.1)',
  },
  dropdownItemText: {
    fontFamily: FONTS.regular,
    fontSize: rs.fs(14),
    color: COLORS.textSecondary,
  },
  dropdownItemTextActive: {
    color: COLORS.neonPink,
    fontFamily: FONTS.medium,
  },
});
