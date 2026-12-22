// Instagram-style full-screen story capture: live camera preview, tap for a
// photo, press-and-hold for a video (auto-stops at MAX_VIDEO_SECONDS), plus a
// gallery button that opens the device photo/video library. No OS camera-app
// hand-off — this is a real in-app viewfinder via expo-camera's `CameraView`.

import React, { useEffect, useRef, useState } from 'react';
import { View, Pressable, StyleSheet, Alert, Linking } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { CameraView, CameraType, FlashMode, useCameraPermissions, useMicrophonePermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import * as haptics from '@/lib/haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import { Images, SwitchCamera, Zap, ZapOff, X } from 'lucide-react-native';
import { COLORS, SPACING, FONTS } from '@/constants/theme';
import * as rs from '@/lib/responsive';

export const MAX_VIDEO_SECONDS = 30;
const HOLD_THRESHOLD_MS = 320;

const RING = 84;
const RING_W = 4;
const RING_R = (RING - RING_W) / 2;
const RING_C = 2 * Math.PI * RING_R;

export interface CapturedMedia {
  uri: string;
  type: 'image' | 'video';
}

interface StoryCameraProps {
  onCaptured: (media: CapturedMedia) => void;
  onClose: () => void;
}

export default function StoryCamera({ onCaptured, onClose }: StoryCameraProps) {
  const insets = useSafeAreaInsets();
  const cameraRef = useRef<CameraView>(null);

  const [camPerm, requestCamPerm] = useCameraPermissions();
  const [micPerm, requestMicPerm] = useMicrophonePermissions();
  const [facing, setFacing] = useState<CameraType>('back');
  const [flash, setFlash] = useState<FlashMode>('off');
  const [mode, setMode] = useState<'picture' | 'video'>('picture');
  const [isReady, setIsReady] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);

  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const heldLongEnough = useRef(false);
  const pendingRecord = useRef(false);
  const releasedWhilePending = useRef(false);
  const isRecordingRef = useRef(false);
  const recordTick = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!camPerm?.granted) requestCamPerm();
    if (!micPerm?.granted) requestMicPerm();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    return () => {
      if (holdTimer.current) clearTimeout(holdTimer.current);
      if (recordTick.current) clearInterval(recordTick.current);
    };
  }, []);

  const startRecording = async () => {
    if (!cameraRef.current) return;
    isRecordingRef.current = true;
    setIsRecording(true);
    setElapsed(0);
    haptics.tap();
    recordTick.current = setInterval(() => setElapsed((e) => Math.min(MAX_VIDEO_SECONDS, e + 0.1)), 100);

    // The user may have already released before the native recorder actually
    // started (deferred one tick behind the `mode="video"` re-render) — stop
    // it almost immediately instead of leaving an orphaned recording running.
    if (releasedWhilePending.current) {
      releasedWhilePending.current = false;
      setTimeout(() => cameraRef.current?.stopRecording(), 60);
    }

    try {
      const video = await cameraRef.current.recordAsync({ maxDuration: MAX_VIDEO_SECONDS });
      if (video?.uri) onCaptured({ uri: video.uri, type: 'video' });
    } catch {
      // User backed out or the OS interrupted the recording — just return to the viewfinder.
    } finally {
      if (recordTick.current) clearInterval(recordTick.current);
      isRecordingRef.current = false;
      setIsRecording(false);
      setMode('picture');
    }
  };

  // Video only starts once the CameraView has actually re-rendered in
  // `mode="video"` — switching the mode is what unlocks `recordAsync`.
  useEffect(() => {
    if (mode === 'video' && pendingRecord.current) {
      pendingRecord.current = false;
      startRecording();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  const handlePressIn = () => {
    heldLongEnough.current = false;
    holdTimer.current = setTimeout(() => {
      heldLongEnough.current = true;
      pendingRecord.current = true;
      setMode('video');
    }, HOLD_THRESHOLD_MS);
  };

  const handlePressOut = async () => {
    if (holdTimer.current) {
      clearTimeout(holdTimer.current);
      holdTimer.current = null;
    }
    if (isRecordingRef.current) {
      cameraRef.current?.stopRecording();
      return;
    }
    if (heldLongEnough.current) {
      // Hold threshold fired but the native recorder hasn't started yet.
      releasedWhilePending.current = true;
      return;
    }
    if (!isReady || !cameraRef.current) return;
    try {
      haptics.tap();
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.85 });
      if (photo?.uri) onCaptured({ uri: photo.uri, type: 'image' });
    } catch {
      Alert.alert('Could not capture photo', 'Please try again.');
    }
  };

  const openGallery = async () => {
    haptics.tap();
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission needed', 'Allow photo & video access to choose story media.');
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images', 'videos'],
      quality: 1,
      videoMaxDuration: MAX_VIDEO_SECONDS,
    });
    if (res.canceled || !res.assets?.[0]) return;
    const asset = res.assets[0];
    onCaptured({ uri: asset.uri, type: asset.type === 'video' ? 'video' : 'image' });
  };

  const flipCamera = () => {
    haptics.tap();
    setFacing((f) => (f === 'back' ? 'front' : 'back'));
  };

  const cycleFlash = () => {
    haptics.tap();
    setFlash((f) => (f === 'off' ? 'on' : f === 'on' ? 'auto' : 'off'));
  };

  // Permission state still resolving.
  if (camPerm === null || micPerm === null) {
    return <View style={styles.root} />;
  }

  if (!camPerm.granted) {
    return (
      <View style={[styles.root, styles.permissionGate]}>
        <Pressable
          style={[styles.iconBtn, styles.gateCloseBtn, { top: insets.top + SPACING.sm }]}
          onPress={onClose}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Cancel"
        >
          <X size={rs.ms(20)} color={COLORS.white} />
        </Pressable>
        <Text style={styles.permTitle}>Camera access needed</Text>
        <Text style={styles.permBody}>
          Reveli needs your camera to capture photos and videos for your story.
        </Text>
        <Pressable
          style={styles.permBtn}
          onPress={camPerm.canAskAgain ? requestCamPerm : () => Linking.openSettings()}
        >
          <Text style={styles.permBtnText}>{camPerm.canAskAgain ? 'Enable Camera' : 'Open Settings'}</Text>
        </Pressable>
        <Pressable style={styles.permGalleryBtn} onPress={openGallery}>
          <Text style={styles.permGalleryText}>Choose from Gallery instead</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <CameraView
        ref={cameraRef}
        style={StyleSheet.absoluteFill}
        facing={facing}
        flash={flash}
        mode={mode}
        mute={!micPerm.granted}
        onCameraReady={() => setIsReady(true)}
      />

      {/* Top controls */}
      <View style={[styles.topBar, { top: insets.top + SPACING.sm }]}>
        <Pressable style={styles.iconBtn} onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close camera">
          <X size={rs.ms(20)} color={COLORS.white} />
        </Pressable>
        {isRecording && (
          <View style={styles.recBadge}>
            <View style={styles.recDot} />
            <Text style={styles.recText}>{elapsed.toFixed(1)}s</Text>
          </View>
        )}
        <Pressable style={styles.iconBtn} onPress={cycleFlash} hitSlop={10} accessibilityRole="button" accessibilityLabel="Toggle flash">
          {flash === 'off' ? (
            <ZapOff size={rs.ms(20)} color={COLORS.white} />
          ) : (
            <Zap size={rs.ms(20)} color={flash === 'on' ? COLORS.neonPink : COLORS.white} fill={flash === 'on' ? COLORS.neonPink : 'transparent'} />
          )}
        </Pressable>
      </View>

      {/* Bottom controls */}
      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + SPACING.lg }]}>
        <Text style={styles.hint}>{isRecording ? 'Recording…' : 'Tap for photo · Hold for video'}</Text>

        <View style={styles.controlsRow}>
          <Pressable style={styles.sideBtn} onPress={openGallery} accessibilityRole="button" accessibilityLabel="Choose from gallery">
            <Images size={rs.ms(22)} color={COLORS.white} />
          </Pressable>

          <Pressable
            onPressIn={handlePressIn}
            onPressOut={handlePressOut}
            disabled={!isReady}
            style={styles.captureOuter}
            accessibilityRole="button"
            accessibilityLabel="Tap for photo, hold for video"
          >
            {isRecording && (
              <Svg width={RING} height={RING} style={StyleSheet.absoluteFill}>
                <Circle
                  cx={RING / 2}
                  cy={RING / 2}
                  r={RING_R}
                  stroke={COLORS.danger}
                  strokeWidth={RING_W}
                  fill="none"
                  strokeDasharray={RING_C}
                  strokeDashoffset={RING_C * (1 - elapsed / MAX_VIDEO_SECONDS)}
                  strokeLinecap="round"
                  transform={`rotate(-90 ${RING / 2} ${RING / 2})`}
                />
              </Svg>
            )}
            <View style={[styles.captureInner, isRecording && styles.captureInnerRecording]} />
          </Pressable>

          <Pressable style={styles.sideBtn} onPress={flipCamera} accessibilityRole="button" accessibilityLabel="Flip camera">
            <SwitchCamera size={rs.ms(22)} color={COLORS.white} />
          </Pressable>
        </View>
      </View>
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
  iconBtn: {
    width: rs.ms(40),
    height: rs.ms(40),
    borderRadius: rs.ms(20),
    backgroundColor: 'rgba(0,0,0,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  recBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs.ms(6),
    backgroundColor: 'rgba(0,0,0,0.5)',
    paddingHorizontal: SPACING.md,
    paddingVertical: rs.ms(6),
    borderRadius: rs.ms(999),
  },
  recDot: {
    width: rs.ms(7),
    height: rs.ms(7),
    borderRadius: rs.ms(4),
    backgroundColor: COLORS.danger,
  },
  recText: {
    fontFamily: FONTS.semiBold,
    fontSize: rs.fs(13),
    color: COLORS.white,
  },
  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    gap: SPACING.lg,
  },
  hint: {
    fontFamily: FONTS.medium,
    fontSize: rs.fs(12),
    color: 'rgba(255,255,255,0.75)',
    letterSpacing: 0.3,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    paddingHorizontal: SPACING.xxl,
  },
  sideBtn: {
    width: rs.ms(48),
    height: rs.ms(48),
    borderRadius: rs.ms(24),
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  captureOuter: {
    width: RING,
    height: RING,
    borderRadius: RING / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  captureInner: {
    width: rs.ms(66),
    height: rs.ms(66),
    borderRadius: rs.ms(33),
    backgroundColor: COLORS.white,
    borderWidth: 4,
    borderColor: 'rgba(255,255,255,0.35)',
  },
  captureInnerRecording: {
    width: rs.ms(32),
    height: rs.ms(32),
    borderRadius: rs.ms(8),
    backgroundColor: COLORS.danger,
    borderColor: 'rgba(255,255,255,0.35)',
  },
  permissionGate: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.xxl,
    gap: SPACING.md,
  },
  gateCloseBtn: {
    position: 'absolute',
    left: SPACING.lg,
  },
  permTitle: {
    fontFamily: FONTS.semiBold,
    fontSize: rs.fs(20),
    color: COLORS.white,
    textAlign: 'center',
  },
  permBody: {
    fontFamily: FONTS.regular,
    fontSize: rs.fs(14),
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: rs.fs(20),
  },
  permBtn: {
    marginTop: SPACING.md,
    backgroundColor: COLORS.neonPink,
    borderRadius: rs.ms(14),
    paddingHorizontal: SPACING.xl,
    paddingVertical: rs.ms(14),
  },
  permBtnText: {
    fontFamily: FONTS.semiBold,
    fontSize: rs.fs(15),
    color: COLORS.white,
  },
  permGalleryBtn: {
    paddingVertical: SPACING.sm,
  },
  permGalleryText: {
    fontFamily: FONTS.medium,
    fontSize: rs.fs(14),
    color: COLORS.textSecondary,
    textDecorationLine: 'underline',
  },
});
