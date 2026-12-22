// Payment-method selector. Two groups, mirroring how leading consumer apps
// present payments: UPI as branded app tiles up top (fastest path), then a clean
// list of the remaining methods. Selection is fully controlled by the parent.

import React from 'react';
import { View, Pressable, StyleSheet, Image, ScrollView } from 'react-native';
import { Text } from '@/components/ui/AppText';
import * as haptics from '@/lib/haptics';
import { Check } from 'lucide-react-native';
import { COLORS, TYPOGRAPHY, FONTS, SPACING, RADIUS, HOLO_SHIMMER } from '@/constants/theme';
import { ShimmerBorder } from '@/components/ui';
import { LogoUpi, LogoCard } from './PaymentLogos';
import type { MethodId, PaymentMethod, UpiApp } from './types';
import * as rs from '@/lib/responsive';

interface PaymentMethodsProps {
  /** UPI apps actually installed on this device. */
  upiApps: UpiApp[];
  /** False while discovery is still running, so we don't flash "none found". */
  upiAppsLoaded?: boolean;
  methods: PaymentMethod[];
  /** `null` = nothing chosen yet, which is how the screen starts. */
  selected: MethodId | null;
  selectedUpiApp: string;
  onSelectUpi: (appId: string) => void;
  onSelectMethod: (id: MethodId) => void;
}

export function PaymentMethods({
  upiApps,
  upiAppsLoaded = true,
  methods,
  selected,
  selectedUpiApp,
  onSelectUpi,
  onSelectMethod,
}: PaymentMethodsProps) {
  // Nothing to hand off to — say so plainly rather than showing a dead UPI row.
  if (upiAppsLoaded && upiApps.length === 0) {
    return (
      <View>
        <Text style={styles.groupLabel}>UPI</Text>
        <View style={styles.upiEmpty}>
          <LogoUpi size={rs.ms(26)} />
          <Text style={styles.upiEmptyText}>
            No UPI app found on this device. Install one, or pay by card below.
          </Text>
        </View>

        <Text style={styles.groupLabel}>More ways to pay</Text>
        {methods.map((m) => (
          <MethodRow
            key={m.id}
            method={m}
            selected={selected === m.id}
            onPress={() => {
              haptics.tap();
              onSelectMethod(m.id);
            }}
          />
        ))}
      </View>
    );
  }

  return (
    <View>
      <Text style={styles.groupLabel}>UPI — instant, no extra charges</Text>
      {/* Horizontally scrollable: a user can have many UPI apps installed and
          we show all of them rather than an arbitrary top few. */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.upiScroll}
        contentContainerStyle={styles.upiRow}
      >
        {upiApps.map((app) => {
          const active = selected === 'upi' && selectedUpiApp === app.id;
          return (
            <Pressable
              key={app.id}
              onPress={() => {
                haptics.tap();
                onSelectUpi(app.id);
              }}
              accessibilityRole="radio"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`Pay with ${app.label}`}
              style={styles.upiTile}
            >
              {active ? (
                <ShimmerBorder
                  borderRadius={RADIUS.card - 6}
                  innerColor={COLORS.glassCard}
                  colors={HOLO_SHIMMER}
                  spinDuration={4200}
                  innerStyle={styles.upiInner}
                >
                  <UpiBadge app={app} />
                  <Text style={styles.upiLabel} numberOfLines={1}>{app.short}</Text>
                  <View style={styles.upiCheck}>
                    <Check size={rs.ms(11)} color={COLORS.appBlack} strokeWidth={3} />
                  </View>
                </ShimmerBorder>
              ) : (
                <View style={[styles.upiInner, styles.upiIdle]}>
                  <UpiBadge app={app} />
                  <Text style={styles.upiLabel} numberOfLines={1}>{app.short}</Text>
                </View>
              )}
            </Pressable>
          );
        })}
      </ScrollView>

      <Text style={styles.groupLabel}>More ways to pay</Text>
      {methods.map((m) => (
        <MethodRow
          key={m.id}
          method={m}
          selected={selected === m.id}
          onPress={() => {
            haptics.tap();
            onSelectMethod(m.id);
          }}
        />
      ))}
    </View>
  );
}

function UpiBadge({ app }: { app: UpiApp }) {
  // The app's own icon, as reported by the device. Not our rendition of it —
  // this is the same artwork the user sees on their home screen, so the tile
  // matches the app that's about to open and can never drift from the brand.
  //
  // The generic UPI mark only stands in when the device gave us nothing, which
  // is better than guessing at a logo we'd inevitably get wrong.
  if (app.iconUri) {
    return <Image source={{ uri: app.iconUri }} style={styles.upiIcon} resizeMode="contain" />;
  }
  return <LogoUpi size={rs.ms(38)} />;
}

function MethodRow({ method, selected, onPress }: { method: PaymentMethod; selected: boolean; onPress: () => void }) {
  const { Icon } = method;
  const accent = method.id === 'coins';
  // Cards get the real network mark; other methods keep their clean tinted icon.
  const body = (
    <View style={styles.methodRow}>
      {method.id === 'card' ? (
        <View style={styles.methodLogo}>
          <LogoCard size={rs.ms(42)} />
        </View>
      ) : (
        <View style={[styles.methodIcon, accent && styles.methodIconAccent]}>
          <Icon size={rs.ms(20)} color={accent ? COLORS.warning : COLORS.lavender} />
        </View>
      )}
      <View style={styles.methodInfo}>
        <Text style={styles.methodName}>{method.label}</Text>
        <Text style={styles.methodDesc} numberOfLines={1}>{method.description}</Text>
      </View>
      <View style={[styles.radio, selected && styles.radioOn]}>
        {selected ? <View style={styles.radioDot} /> : null}
      </View>
    </View>
  );

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={`${method.label}, ${method.description}`}
      style={styles.methodPressable}
    >
      {selected ? (
        <ShimmerBorder borderRadius={RADIUS.card - 6} innerColor={COLORS.glassCard} innerStyle={styles.methodInner}>
          {body}
        </ShimmerBorder>
      ) : (
        <View style={[styles.methodCard, styles.methodIdle]}>{body}</View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  groupLabel: { ...TYPOGRAPHY.caption, color: COLORS.textSecondary, marginBottom: SPACING.md, marginTop: SPACING.xs },
  upiScroll: { marginBottom: SPACING.lg },
  // Fixed-width tiles: inside a horizontal ScrollView `flex: 1` collapses, and a
  // set width keeps every app the same size however long its name is.
  upiRow: { flexDirection: 'row', gap: SPACING.sm, paddingRight: SPACING.sm },
  upiTile: { width: rs.ms(92) },
  upiInner: { alignItems: 'center', paddingVertical: SPACING.md, gap: SPACING.sm },
  upiIcon: { width: rs.ms(38), height: rs.ms(38), borderRadius: rs.ms(9) },
  upiEmpty: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    padding: SPACING.md,
    marginBottom: SPACING.lg,
    backgroundColor: COLORS.glassCard,
    borderRadius: RADIUS.card - 6,
    borderWidth: 1,
    borderColor: COLORS.stroke,
  },
  upiEmptyText: { ...TYPOGRAPHY.caption, color: COLORS.mutedText, flex: 1 },
  upiIdle: { backgroundColor: COLORS.glassCard, borderRadius: RADIUS.card - 6, borderWidth: 1, borderColor: COLORS.stroke },
  upiLabel: { ...TYPOGRAPHY.label, fontFamily: FONTS.medium, color: COLORS.textPrimary },
  upiCheck: {
    position: 'absolute', top: rs.ms(6), right: rs.ms(6), width: rs.ms(18), height: rs.ms(18), borderRadius: rs.ms(9),
    backgroundColor: COLORS.success, alignItems: 'center', justifyContent: 'center',
  },
  methodPressable: { marginBottom: SPACING.md },
  methodCard: { padding: SPACING.lg, borderRadius: RADIUS.card - 6 },
  methodIdle: { backgroundColor: COLORS.glassCard, borderWidth: 1, borderColor: COLORS.stroke },
  methodInner: { padding: SPACING.lg },
  methodRow: { flexDirection: 'row', alignItems: 'center' },
  methodIcon: { width: rs.ms(42), height: rs.ms(42), borderRadius: rs.ms(13), backgroundColor: 'rgba(163,92,255,0.12)', alignItems: 'center', justifyContent: 'center' },
  methodIconAccent: { backgroundColor: 'rgba(255,184,77,0.14)' },
  methodLogo: { width: rs.ms(42), height: rs.ms(42), borderRadius: rs.ms(13), overflow: 'hidden' },
  methodInfo: { flex: 1, marginLeft: SPACING.md },
  methodName: { ...TYPOGRAPHY.body, fontFamily: FONTS.medium, fontWeight: '600', color: COLORS.textPrimary },
  methodDesc: { ...TYPOGRAPHY.caption, color: COLORS.textSecondary, marginTop: rs.ms(2) },
  radio: { width: rs.ms(22), height: rs.ms(22), borderRadius: rs.ms(11), borderWidth: 2, borderColor: COLORS.stroke, alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: COLORS.neonPink },
  radioDot: { width: rs.ms(10), height: rs.ms(10), borderRadius: rs.ms(5), backgroundColor: COLORS.neonPink },
});

export default PaymentMethods;
