import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { GlassCard, Icon, Screen, Txt } from '@/components/kit';
import { useGround } from '@/store/ground-store';
import { COLORS, RADIUS, SPACING } from '@/theme';

const FRAME = 240;
// Re-arm the scanner this long after a successful read (covers the time the
// result modal is on screen) so we don't fire the same code repeatedly.
const RESCAN_COOLDOWN_MS = 3000;

export default function ScanScreen() {
  const router = useRouter();
  const { venue, activeGate, scan, admittedToday } = useGround();

  const [permission, requestPermission] = useCameraPermissions();
  const [isFocused, setIsFocused] = useState(true);
  const lockRef = useRef(false);
  const askedRef = useRef(false);

  // Pause the camera when the tab loses focus; re-arm the scanner on return.
  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      lockRef.current = false;
      return () => setIsFocused(false);
    }, []),
  );

  // Ask once if the permission is still undetermined.
  useEffect(() => {
    if (!askedRef.current && permission && !permission.granted && permission.canAskAgain) {
      askedRef.current = true;
      requestPermission();
    }
  }, [permission, requestPermission]);

  const runScan = useCallback(
    (code: string) => {
      if (lockRef.current || !code) return;
      lockRef.current = true;
      scan(code);
      router.push('/scan-result');
      setTimeout(() => {
        lockRef.current = false;
      }, RESCAN_COOLDOWN_MS);
    },
    [scan, router],
  );

  const handleScanned = useCallback(
    ({ data }: BarcodeScanningResult) => runScan(data),
    [runScan],
  );

  const sweep = useSharedValue(0);
  useEffect(() => {
    sweep.value = withRepeat(withTiming(1, { duration: 2200, easing: Easing.inOut(Easing.ease) }), -1, true);
  }, [sweep]);

  const lineStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: sweep.value * (FRAME - 8) }],
    opacity: 0.35 + sweep.value * 0.5,
  }));

  // Only entry scanning is supported at the gate now.
  const modeColor = COLORS.success;
  const granted = !!permission?.granted;

  return (
    <Screen
      left={
        <Pressable onPress={() => router.push('/gate-select')} hitSlop={8}>
          <GlassCard hasBorder={false} style={styles.gateChip}>
            <Icon name="door" size={16} color={COLORS.lavender} />
            <View style={styles.gateText}>
              <Txt variant="label" color={COLORS.mutedText}>
                GATE
              </Txt>
              <Txt
                variant="bodySmall"
                color={COLORS.textPrimary}
                numberOfLines={1}
                style={styles.gateName}
              >
                {activeGate.name.replace(' — ', ' · ')}
              </Txt>
            </View>
            <Icon name="chevronRight" size={16} color={COLORS.mutedText} />
          </GlassCard>
        </Pressable>
      }
      right={
        <View style={styles.eventBox}>
          <Txt variant="bodySemi" color={COLORS.textPrimary} numberOfLines={1} style={styles.eventName}>
            {venue.name}
          </Txt>
          <Txt variant="label" color={COLORS.mutedText}>
            Night {venue.currentNight}/{venue.totalNights}
          </Txt>
        </View>
      }
    >
      {/* Viewfinder — live camera with a QR reticle overlay */}
      <View style={styles.viewfinderWrap}>
        <View style={styles.viewfinder}>
          {granted ? (
            <CameraView
              style={StyleSheet.absoluteFill}
              facing="back"
              active={isFocused}
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onBarcodeScanned={handleScanned}
            />
          ) : (
            <View style={styles.permWrap}>
              <Icon name="qr" size={48} color={COLORS.mutedText} />
              <Txt variant="bodySmall" color={COLORS.textSecondary} center style={styles.permText}>
                Camera access is needed to scan tickets at the gate.
              </Txt>
              <Pressable onPress={requestPermission} style={styles.permBtn}>
                <Txt variant="bodySemi" color={COLORS.textPrimary}>
                  Enable camera
                </Txt>
              </Pressable>
            </View>
          )}

          {/* Reticle overlay */}
          <View style={styles.frame} pointerEvents="none">
            <Corner style={styles.tl} color={modeColor} />
            <Corner style={styles.tr} color={modeColor} />
            <Corner style={styles.bl} color={modeColor} />
            <Corner style={styles.br} color={modeColor} />
            {granted && (
              <Animated.View style={[styles.scanLine, lineStyle]}>
                <LinearGradient
                  colors={['transparent', modeColor, 'transparent']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.scanLineFill}
                />
              </Animated.View>
            )}
          </View>

        </View>
      </View>

      <Txt variant="bodySemi" color={COLORS.textPrimary} center style={styles.liveText}>
        🔥 {admittedToday.toLocaleString('en-IN')} have pulled up tonight
      </Txt>
    </Screen>
  );
}

function Corner({ style, color }: { style: object; color: string }) {
  return <View style={[styles.corner, { borderColor: color }, style]} />;
}

const styles = StyleSheet.create({
  gateChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.stroke,
    maxWidth: 175,
  },
  gateText: { flexShrink: 1 },
  gateName: { fontFamily: 'Poppins_600SemiBold' },
  eventBox: { alignItems: 'flex-end', maxWidth: 150 },
  eventName: { textAlign: 'right' },
  viewfinderWrap: { alignItems: 'center' },
  viewfinder: {
    width: '100%',
    aspectRatio: 1,
    maxHeight: 340,
    borderRadius: RADIUS.card,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.stroke,
    overflow: 'hidden',
    backgroundColor: COLORS.deepSurface,
  },
  permWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.md,
    paddingHorizontal: SPACING.xl,
  },
  permText: { maxWidth: 240 },
  permBtn: {
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.md,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: COLORS.brightStroke,
    backgroundColor: COLORS.glassCard,
  },
  frame: {
    width: FRAME,
    height: FRAME,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  corner: {
    position: 'absolute',
    width: 34,
    height: 34,
  },
  tl: { top: 0, left: 0, borderTopWidth: 3, borderLeftWidth: 3, borderTopLeftRadius: 18 },
  tr: { top: 0, right: 0, borderTopWidth: 3, borderRightWidth: 3, borderTopRightRadius: 18 },
  bl: { bottom: 0, left: 0, borderBottomWidth: 3, borderLeftWidth: 3, borderBottomLeftRadius: 18 },
  br: { bottom: 0, right: 0, borderBottomWidth: 3, borderRightWidth: 3, borderBottomRightRadius: 18 },
  scanLine: { position: 'absolute', top: 4, left: 8, right: 8, height: 3 },
  scanLineFill: { flex: 1, borderRadius: 2 },
  liveText: { fontSize: 19, lineHeight: 26, marginTop: SPACING.sm },
});
