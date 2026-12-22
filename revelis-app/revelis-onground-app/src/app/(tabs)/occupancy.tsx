import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';

import { GlassCard, Icon, Screen, StatTile, Txt } from '@/components/kit';
import { useGround } from '@/store/ground-store';
import type { ScanResult } from '@/data/types';
import { COLORS, RADIUS, SPACING } from '@/theme';

export default function OverviewScreen() {
  const router = useRouter();
  const { log, refusedCount, reset } = useGround();
  const grantedCount = log.length - refusedCount;

  return (
    <Screen
      left={<Txt variant="title" style={styles.headerTitle}>History</Txt>}
      right={
        log.length ? (
          <Pressable onPress={reset} hitSlop={8} style={styles.resetBtn}>
            <Icon name="refresh" size={16} color={COLORS.textSecondary} />
            <Txt variant="label" color={COLORS.textSecondary}>
              RESET
            </Txt>
          </Pressable>
        ) : undefined
      }
    >
      <View style={styles.statRow}>
        <StatTile
          label="Granted"
          value={grantedCount.toLocaleString('en-IN')}
          accent={COLORS.success}
          hint="entries allowed"
          icon={<Icon name="check" size={16} color={COLORS.success} />}
        />
        <StatTile
          label="Rejected"
          value={refusedCount.toLocaleString('en-IN')}
          accent={COLORS.danger}
          hint="refused at gate"
          icon={<Icon name="ban" size={16} color={COLORS.danger} />}
        />
      </View>

      {/* Activity */}
      <View style={styles.section}>
        <Txt variant="bodySemi">Recent activity</Txt>
      </View>

      {log.length === 0 ? (
        <GlassCard hasBorder={false} style={styles.empty}>
          <View style={styles.emptyIcon}>
            <Icon name="activity" size={28} color={COLORS.mutedText} />
          </View>
          <Txt variant="bodySmall" color={COLORS.textSecondary} center>
            No scans yet this session.
          </Txt>
        </GlassCard>
      ) : (
        <View style={styles.list}>
          {log.map((r) => (
            <Row
              key={r.id}
              r={r}
              onPress={() => r.ticket && router.push(`/ticket/${r.ticket.code}`)}
            />
          ))}
        </View>
      )}
    </Screen>
  );
}

function Row({ r, onPress }: { r: ScanResult; onPress: () => void }) {
  const color = r.granted ? COLORS.success : COLORS.danger;
  return (
    <GlassCard hasBorder={false} onPress={r.ticket ? onPress : undefined} style={[styles.row, { borderColor: COLORS.stroke }]}>
      <View style={[styles.rowIcon, { backgroundColor: color + '1F', borderColor: color + '55' }]}>
        <Icon name={r.granted ? 'check' : 'close'} size={20} color={color} />
      </View>
      <View style={{ flex: 1 }}>
        <Txt variant="bodySmall" color={COLORS.textPrimary} numberOfLines={1}>
          {r.ticket?.holder ?? 'Unknown ticket'}
        </Txt>
        <Txt variant="caption" color={COLORS.textSecondary} numberOfLines={1}>
          {r.code}
          {r.ticket ? ` · ${passLabel(r.ticket.passType)}` : ''}
        </Txt>
      </View>
      <View style={styles.rowRight}>
        <Txt variant="caption" color={COLORS.textSecondary}>
          {fmtTime(r.at)}
        </Txt>
        <Txt variant="label" color={COLORS.mutedText}>
          {fmtDate(r.at)}
        </Txt>
      </View>
    </GlassCard>
  );
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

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

function fmtDate(ms: number) {
  const d = new Date(ms);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

const styles = StyleSheet.create({
  headerTitle: { fontSize: 20, lineHeight: 26 },
  resetBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },

  statRow: { flexDirection: 'row', gap: SPACING.md },
  section: { gap: 2, marginTop: SPACING.sm },

  empty: { alignItems: 'center', gap: SPACING.sm, padding: SPACING.xl, borderWidth: 1, borderColor: COLORS.stroke },
  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.elevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: { gap: SPACING.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, padding: SPACING.md, borderWidth: 1 },
  rowIcon: { width: 42, height: 42, borderRadius: RADIUS.full, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  rowRight: { alignItems: 'flex-end', gap: 4 },
});
