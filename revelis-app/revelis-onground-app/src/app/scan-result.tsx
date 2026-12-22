import React, { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';

import { GlassCard, Icon, IconName, Txt } from '@/components/kit';
import { useGround } from '@/store/ground-store';
import type { ScanOutcome } from '@/data/types';
import { COLORS, RADIUS, SPACING } from '@/theme';

interface Visual {
  icon: IconName;
  color: string;
  glow: string;
  title: string;
}

const VISUALS: Record<ScanOutcome, Visual> = {
  admit: { icon: 'check', color: COLORS.success, glow: COLORS.successGlow, title: 'Admitted' },
  readmit: { icon: 'refresh', color: COLORS.success, glow: COLORS.successGlow, title: 'Re-entry OK' },
  passout: { icon: 'logOut', color: COLORS.info, glow: COLORS.infoGlow, title: 'Pass-out Stamped' },
  duplicate: { icon: 'alert', color: COLORS.warning, glow: COLORS.warningGlow, title: 'Already Inside' },
  not_out: { icon: 'alert', color: COLORS.warning, glow: COLORS.warningGlow, title: 'No Pass-out' },
  not_inside: { icon: 'alert', color: COLORS.warning, glow: COLORS.warningGlow, title: 'Not Checked In' },
  invalid: { icon: 'ban', color: COLORS.danger, glow: COLORS.dangerGlow, title: 'Invalid Ticket' },
  wrong_night: { icon: 'moon', color: COLORS.danger, glow: COLORS.dangerGlow, title: 'Wrong Night' },
  wrong_gate: { icon: 'door', color: COLORS.danger, glow: COLORS.dangerGlow, title: 'Wrong Gate' },
  revoked: { icon: 'ban', color: COLORS.danger, glow: COLORS.dangerGlow, title: 'Ticket Blocked' },
};

export default function ScanResultModal() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { lastResult, clearResult } = useGround();

  useEffect(() => {
    if (!lastResult) return;
    const pattern = lastResult.granted
      ? Haptics.NotificationFeedbackType.Success
      : lastResult.outcome === 'invalid' || lastResult.outcome === 'revoked'
        ? Haptics.NotificationFeedbackType.Error
        : Haptics.NotificationFeedbackType.Warning;
    Haptics.notificationAsync(pattern).catch(() => {});
  }, [lastResult]);

  const close = () => {
    clearResult();
    router.back();
  };

  if (!lastResult) {
    // Nothing to show (deep-linked) — bounce back.
    return (
      <Pressable style={styles.backdrop} onPress={close}>
        <Txt color={COLORS.textSecondary}>No scan to show</Txt>
      </Pressable>
    );
  }

  const v = VISUALS[lastResult.outcome];
  const t = lastResult.ticket;
  const scannedAt = `${fmtTime(lastResult.at)} · ${fmtDate(lastResult.at)}`;

  return (
    <View style={[styles.backdrop, { paddingTop: insets.top }]}>
      <LinearGradient colors={[v.glow, 'transparent']} style={styles.topGlow} pointerEvents="none" />

      <Pressable style={styles.closeBtn} onPress={close} hitSlop={12}>
        <Icon name="close" size={30} color={COLORS.textPrimary} />
      </Pressable>

      <Animated.View entering={FadeIn.duration(220)} style={styles.center}>
        <View style={[styles.badge, { borderColor: v.color, backgroundColor: v.glow }]}>
          <Icon name={v.icon} size={56} color={v.color} strokeWidth={2.4} />
        </View>
        <Txt variant="sectionTitle" color={v.color} center style={styles.title}>
          {v.title}
        </Txt>
      </Animated.View>

      <Animated.View
        entering={FadeInDown.duration(260)}
        style={[styles.bottom, { paddingBottom: insets.bottom + SPACING.lg }]}
      >
        {t ? (
          <GlassCard hasBorder={false} style={styles.ticketCard}>
            <Field label={lastResult.granted ? 'Admitted' : 'Guest'} value={t.holder} />
            <Field label="Pass type" value={passLabel(t.passType)} />
            <Field label="Scanned" value={scannedAt} />
          </GlassCard>
        ) : (
          <GlassCard hasBorder={false} style={styles.ticketCard}>
            <Field label="Code" value={lastResult.code} />
            <Field label="Scanned" value={scannedAt} />
          </GlassCard>
        )}

        <Pressable onPress={close} style={styles.nextScan} accessibilityRole="button" accessibilityLabel="Next scan">
          <Txt variant="bodySemi" color={COLORS.textPrimary} style={styles.nextScanText}>
            Next scan
          </Txt>
        </Pressable>
      </Animated.View>
    </View>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.field}>
      <Txt variant="label" color={COLORS.mutedText}>
        {label.toUpperCase()}
      </Txt>
      <Txt variant="bodySemi" color={COLORS.textPrimary}>
        {value}
      </Txt>
    </View>
  );
}

function passLabel(p: string) {
  return p === 'single' ? 'Single night' : p === 'multinight' ? 'Multi-night' : 'Season';
}

function fmtTime(ms: number) {
  const d = new Date(ms);
  const h = d.getHours();
  const m = d.getMinutes().toString().padStart(2, '0');
  const ap = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${m} ${ap}`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function fmtDate(ms: number) {
  const d = new Date(ms);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.96)', paddingHorizontal: SPACING.xl },
  topGlow: { position: 'absolute', top: 0, left: 0, right: 0, height: 320 },
  closeBtn: {
    alignSelf: 'flex-end',
    width: 48,
    height: 48,
    borderRadius: RADIUS.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.glassCard,
    borderWidth: 1,
    borderColor: COLORS.stroke,
    marginTop: SPACING.sm,
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: SPACING.md },
  badge: {
    width: 132,
    height: 132,
    borderRadius: RADIUS.full,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.sm,
  },
  title: { marginTop: SPACING.xs },
  bottom: { gap: SPACING.lg },
  ticketCard: { padding: SPACING.lg, gap: SPACING.lg },
  field: { gap: 2 },
  nextScan: { alignItems: 'center', paddingVertical: SPACING.md },
  nextScanText: { textDecorationLine: 'underline' },
});
