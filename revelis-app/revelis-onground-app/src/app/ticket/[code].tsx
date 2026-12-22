import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GlassCard, GradientButton, Icon, Pill, Screen, Txt } from '@/components/kit';
import { TIER_META, useGround } from '@/store/ground-store';
import type { ScanMode, TicketStatus } from '@/data/types';
import { COLORS, GRADIENTS, RADIUS, SPACING } from '@/theme';

const STATUS_META: Record<TicketStatus, { label: string; color: string; bg: string }> = {
  valid: { label: 'Not entered', color: COLORS.textSecondary, bg: 'rgba(255,255,255,0.05)' },
  inside: { label: 'Inside now', color: COLORS.success, bg: COLORS.successGlow },
  stepped_out: { label: 'Stepped out', color: COLORS.warning, bg: COLORS.warningGlow },
  revoked: { label: 'Refunded / blocked', color: COLORS.danger, bg: COLORS.dangerGlow },
};

export default function TicketDetail() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { lookup, scan, venue, activeGate, gates } = useGround();

  const ticket = lookup(code ?? '');

  const act = (mode: ScanMode) => {
    if (!ticket) return;
    scan(ticket.code, mode);
    router.replace('/scan-result');
  };

  if (!ticket) {
    return (
      <Screen title="Ticket" tabBarInset={false}>
        <GlassCard hasBorder={false} style={styles.notFound}>
          <Icon name="ban" size={32} color={COLORS.danger} />
          <Txt variant="bodySemi" center>
            {code} not found
          </Txt>
        </GlassCard>
      </Screen>
    );
  }

  const tier = TIER_META[ticket.tier];
  const status = STATUS_META[ticket.status];
  const validTonight = ticket.validNights.includes(venue.currentNight);
  const gateOk = !ticket.allowedGates || ticket.allowedGates.includes(activeGate.id);

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.appBlack }}>
      <Pressable onPress={() => router.back()} hitSlop={10} style={[styles.back, { top: insets.top + 8 }]}>
        <Icon name="arrowLeft" size={22} color={COLORS.textPrimary} />
      </Pressable>

      <Screen title={`Ticket ${ticket.code}`} tabBarInset={false}>
        {/* Identity card */}
        <GlassCard style={styles.idCard} borderColors={[tier.color, COLORS.royalPurple]}>
          <View style={styles.idHead}>
            <View style={{ flex: 1 }}>
              <Txt variant="title">{ticket.holder}</Txt>
              <Pill label={tier.label} color={tier.color} bg={tier.color + '22'} style={styles.tierPill} />
            </View>
            <View style={[styles.statusDot, { backgroundColor: status.bg, borderColor: status.color }]}>
              <Txt variant="label" color={status.color} center>
                {status.label.toUpperCase()}
              </Txt>
            </View>
          </View>

          <View style={styles.metaGrid}>
            <Meta label="Pass type" value={passLabel(ticket.passType)} />
            <Meta label="Party size" value={`${ticket.partySize}`} />
            <Meta label="Valid nights" value={ticket.validNights.length === 9 ? 'All 9' : ticket.validNights.join(', ')} />
            <Meta
              label="Allowed gates"
              value={ticket.allowedGates ? ticket.allowedGates.map((id) => gates.find((g) => g.id === id)?.name.split(' — ')[0] ?? id).join(', ') : 'Any gate'}
            />
          </View>
        </GlassCard>

        {/* Eligibility checks */}
        <View style={styles.checks}>
          <Check ok={ticket.status !== 'revoked'} label="Ticket is active (not refunded)" />
          <Check ok={validTonight} label={`Valid for tonight (Night ${venue.currentNight})`} />
          <Check ok={gateOk} label={`Allowed at ${activeGate.name.split(' — ')[0]}`} />
        </View>

        {/* Context-aware actions */}
        <View style={styles.actions}>
          {ticket.status === 'valid' && (
            <GradientButton
              title="Admit entry"
              onPress={() => act('entry')}
              fillColors={GRADIENTS.success}
              textColor={COLORS.black}
              icon={<Icon name="logIn" size={18} color={COLORS.black} />}
            />
          )}
          {ticket.status === 'inside' && (
            <GradientButton
              title="Stamp pass-out"
              onPress={() => act('passout')}
              fillColors={GRADIENTS.warning}
              textColor={COLORS.black}
              icon={<Icon name="logOut" size={18} color={COLORS.black} />}
            />
          )}
          {ticket.status === 'stepped_out' && (
            <GradientButton
              title="Re-admit"
              onPress={() => act('reentry')}
              fillColors={GRADIENTS.success}
              textColor={COLORS.black}
              icon={<Icon name="refresh" size={18} color={COLORS.black} />}
            />
          )}
          {ticket.status === 'revoked' && (
            <GlassCard hasBorder={false} style={styles.blockedNote}>
              <Icon name="ban" size={18} color={COLORS.danger} />
              <Txt variant="bodySmall" color={COLORS.textSecondary} style={{ flex: 1 }}>
                This ticket was refunded via the instant-refund engine. Entry must be refused.
              </Txt>
            </GlassCard>
          )}
        </View>
      </Screen>
    </View>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.meta}>
      <Txt variant="label" color={COLORS.mutedText}>
        {label.toUpperCase()}
      </Txt>
      <Txt variant="bodySmall" color={COLORS.textPrimary} style={styles.metaVal}>
        {value}
      </Txt>
    </View>
  );
}

function Check({ ok, label }: { ok: boolean; label: string }) {
  return (
    <View style={styles.checkRow}>
      <View style={[styles.checkIcon, { backgroundColor: (ok ? COLORS.success : COLORS.danger) + '1F' }]}>
        <Icon name={ok ? 'check' : 'close'} size={14} color={ok ? COLORS.success : COLORS.danger} />
      </View>
      <Txt variant="bodySmall" color={ok ? COLORS.textPrimary : COLORS.textSecondary}>
        {label}
      </Txt>
    </View>
  );
}

function passLabel(p: string) {
  return p === 'single' ? 'Single night' : p === 'multinight' ? 'Multi-night' : 'Season pass';
}

const styles = StyleSheet.create({
  back: { position: 'absolute', left: SPACING.lg, zIndex: 10, padding: 6 },
  notFound: { alignItems: 'center', gap: SPACING.md, padding: SPACING.xl, borderWidth: 1, borderColor: COLORS.stroke },
  idCard: { padding: SPACING.lg, gap: SPACING.lg },
  idHead: { flexDirection: 'row', gap: SPACING.md },
  tierPill: { marginTop: SPACING.sm },
  statusDot: { borderRadius: RADIUS.chip, borderWidth: 1, paddingHorizontal: SPACING.md, paddingVertical: 8, maxWidth: 110, justifyContent: 'center' },
  metaGrid: { flexDirection: 'row', flexWrap: 'wrap', borderTopWidth: 1, borderTopColor: COLORS.stroke, paddingTop: SPACING.lg, rowGap: SPACING.lg },
  meta: { width: '50%', gap: 3 },
  metaVal: { fontFamily: 'Poppins_600SemiBold' },
  checks: { gap: SPACING.md, paddingHorizontal: SPACING.xs },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  checkIcon: { width: 26, height: 26, borderRadius: RADIUS.full, alignItems: 'center', justifyContent: 'center' },
  actions: { gap: SPACING.md, marginTop: SPACING.xs },
  blockedNote: { flexDirection: 'row', gap: SPACING.md, alignItems: 'center', padding: SPACING.lg, borderWidth: 1, borderColor: COLORS.danger + '44' },
});
