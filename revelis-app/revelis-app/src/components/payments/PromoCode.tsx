// Promo-code field with full interaction states: idle → applying → applied /
// error. Pure UI — it owns only the local input text and delegates apply/remove
// to the parent via callbacks, so the actual discount logic lives elsewhere and
// can be wired to any backend later.

import React, { useState } from 'react';
import { View, Pressable, StyleSheet, ActivityIndicator } from 'react-native';
import { Text, TextInput } from '@/components/ui/AppText';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';
import * as haptics from '@/lib/haptics';
import { BadgePercent, Check, X } from 'lucide-react-native';
import { COLORS, TYPOGRAPHY, FONTS, SPACING, RADIUS } from '@/constants/theme';
import type { PromoState } from './types';
import * as rs from '@/lib/responsive';

interface PromoCodeProps {
  state: PromoState;
  onApply: (code: string) => void;
  onRemove: () => void;
}

export function PromoCode({ state, onApply, onRemove }: PromoCodeProps) {
  const [code, setCode] = useState('');
  const applying = state.status === 'applying';
  const applied = state.status === 'applied';
  const error = state.status === 'error';

  const submit = () => {
    const trimmed = code.trim();
    if (!trimmed || applying) return;
    haptics.tap();
    onApply(trimmed);
  };

  const remove = () => {
    haptics.tap();
    setCode('');
    onRemove();
  };

  if (applied) {
    return (
      <Animated.View entering={FadeIn.duration(220)} layout={LinearTransition.springify()} style={styles.appliedCard}>
        <View style={styles.appliedIcon}>
          <Check size={rs.ms(14)} color={COLORS.appBlack} strokeWidth={3} />
        </View>
        <View style={styles.appliedInfo}>
          <Text style={styles.appliedCode}>{state.code} applied</Text>
          {state.savingsLabel ? <Text style={styles.appliedSavings}>{state.savingsLabel}</Text> : null}
        </View>
        <Pressable
          onPress={remove}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel={`Remove promo code ${state.code}`}
          style={styles.removeBtn}
        >
          <X size={rs.ms(16)} color={COLORS.textSecondary} />
        </Pressable>
      </Animated.View>
    );
  }

  return (
    <Animated.View layout={LinearTransition.springify()}>
      <View style={[styles.inputRow, error && styles.inputRowError]}>
        <BadgePercent size={rs.ms(18)} color={error ? COLORS.danger : COLORS.lavender} />
        <TextInput
          value={code}
          onChangeText={(t) => setCode(t.toUpperCase())}
          placeholder="Add promo code"
          placeholderTextColor={COLORS.mutedText}
          autoCapitalize="characters"
          autoCorrect={false}
          returnKeyType="done"
          onSubmitEditing={submit}
          editable={!applying}
          style={styles.input}
          accessibilityLabel="Promo code"
        />
        <Pressable
          onPress={submit}
          disabled={!code.trim() || applying}
          accessibilityRole="button"
          accessibilityLabel="Apply promo code"
          accessibilityState={{ disabled: !code.trim() || applying }}
          style={[styles.applyBtn, (!code.trim() || applying) && styles.applyBtnDisabled]}
        >
          {applying ? (
            <ActivityIndicator size="small" color={COLORS.lavender} />
          ) : (
            <Text style={[styles.applyText, !code.trim() && styles.applyTextDisabled]}>Apply</Text>
          )}
        </Pressable>
      </View>
      {error && state.message ? (
        <Animated.Text entering={FadeIn.duration(180)} exiting={FadeOut} style={styles.errorText}>
          {state.message}
        </Animated.Text>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.glassCard,
    borderRadius: RADIUS.card - 6,
    borderWidth: 1,
    borderColor: COLORS.stroke,
    borderStyle: 'dashed',
    paddingLeft: SPACING.md,
    paddingRight: SPACING.xs,
    height: rs.ms(52),
  },
  inputRowError: { borderColor: COLORS.danger, borderStyle: 'solid' },
  input: { flex: 1, ...TYPOGRAPHY.body, color: COLORS.textPrimary, letterSpacing: 1, paddingVertical: 0 },
  applyBtn: { paddingHorizontal: SPACING.md, height: rs.ms(40), borderRadius: RADIUS.button, alignItems: 'center', justifyContent: 'center', minWidth: rs.ms(64) },
  applyBtnDisabled: { opacity: 0.5 },
  applyText: { ...TYPOGRAPHY.body, fontFamily: FONTS.semiBold, fontWeight: '700', color: COLORS.lavender },
  applyTextDisabled: { color: COLORS.mutedText },
  errorText: { ...TYPOGRAPHY.caption, color: COLORS.danger, marginTop: SPACING.sm, marginLeft: SPACING.xs },
  appliedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    backgroundColor: 'rgba(50,232,117,0.08)',
    borderRadius: RADIUS.card - 6,
    borderWidth: 1,
    borderColor: 'rgba(50,232,117,0.3)',
    padding: SPACING.md,
  },
  appliedIcon: { width: rs.ms(24), height: rs.ms(24), borderRadius: rs.ms(12), backgroundColor: COLORS.success, alignItems: 'center', justifyContent: 'center' },
  appliedInfo: { flex: 1 },
  appliedCode: { ...TYPOGRAPHY.body, fontFamily: FONTS.semiBold, fontWeight: '700', color: COLORS.textPrimary, letterSpacing: 0.5 },
  appliedSavings: { ...TYPOGRAPHY.caption, color: COLORS.success, marginTop: rs.ms(1) },
  removeBtn: { width: rs.ms(30), height: rs.ms(30), alignItems: 'center', justifyContent: 'center' },
});

export default PromoCode;
