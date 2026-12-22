import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';

import { GlassCard, Icon, Pill, Txt } from '@/components/kit';
import { useGround } from '@/store/ground-store';
import { COLORS, RADIUS, SPACING } from '@/theme';

export default function GateSelectModal() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { gates, activeGateId, setActiveGate } = useGround();

  const choose = (id: string, open: boolean) => {
    if (!open) return;
    Haptics.selectionAsync().catch(() => {});
    setActiveGate(id);
    router.back();
  };

  return (
    <View style={[styles.root, { paddingTop: SPACING.lg }]}>
      <View style={styles.handle} />
      <View style={styles.header}>
        <Txt variant="title">Gates</Txt>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Icon name="close" size={24} color={COLORS.textSecondary} />
        </Pressable>
      </View>
      <Txt variant="bodySmall" color={COLORS.textSecondary} style={styles.sub}>
        Scans are recorded against the active gate.
      </Txt>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + SPACING.xl }}
      >
        <View style={styles.list}>
          {gates.map((g) => {
            const active = g.id === activeGateId;
            const open = g.status === 'open';
            return (
              <GlassCard
                key={g.id}
                holo={active}
                hasBorder={false}
                onPress={() => choose(g.id, open)}
                style={[styles.row, !open && styles.rowClosed, active && styles.rowActive]}
              >
                <View style={styles.iconWrap}>
                  <Icon name="door" size={22} color={active ? COLORS.white : COLORS.textSecondary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Txt variant="bodySemi" color={open ? COLORS.textPrimary : COLORS.mutedText}>
                    {g.name}
                  </Txt>
                  <Txt variant="caption" color={COLORS.textSecondary}>
                    {g.zone} · {g.inside.toLocaleString('en-IN')}/{g.capacity.toLocaleString('en-IN')} inside
                  </Txt>
                </View>
                {active ? (
                  <Pill label="Active" color={COLORS.success} bg={COLORS.successGlow} />
                ) : !open ? (
                  <Pill label="Closed" color={COLORS.mutedText} />
                ) : (
                  <Icon name="chevronRight" size={18} color={COLORS.mutedText} />
                )}
              </GlassCard>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.deepSurface, paddingHorizontal: SPACING.xl },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.brightStroke,
    alignSelf: 'center',
    marginBottom: SPACING.lg,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sub: { marginTop: 4, marginBottom: SPACING.lg },
  list: { gap: SPACING.md },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.stroke,
  },
  // Active card's border is the holo shimmer ring, so drop the inner hairline.
  rowActive: { borderWidth: 0 },
  rowClosed: { opacity: 0.55 },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.elevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
