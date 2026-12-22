import React, { useEffect, useMemo, useRef } from 'react';
import { View, StyleSheet } from 'react-native';
import { Text, TextInput } from '@/components/ui/AppText';
import { CreditCard, Lock } from 'lucide-react-native';

import BottomSheet from '@/components/ui/BottomSheet';
import { GradientButton } from '@/components/ui';
import { COLORS, TYPOGRAPHY, SPACING, RADIUS } from '@/constants/theme';
import * as rs from '@/lib/responsive';

// Card entry gets its own drawer rather than expanding inline inside the method
// list. Four fields (one of them a keypad-only CVV) buried under a scrolling
// list of other payment options is easy to miss and awkward to fill; a drawer
// puts the form in front of the user with the keyboard managed for it.
//
// State stays in the checkout screen — this is a presentation shell. The pay
// button here calls straight into the same `onPay` the main CTA uses, so the
// payment path is completely unchanged.

export interface CardDetailsSheetProps {
  visible: boolean;
  onClose: () => void;
  cardNumber: string;
  onChangeCardNumber: (v: string) => void;
  cardExpiry: string;
  onChangeCardExpiry: (v: string) => void;
  cardCvv: string;
  onChangeCardCvv: (v: string) => void;
  cardName: string;
  onChangeCardName: (v: string) => void;
  /** Formatted total, e.g. "₹1,240". */
  amountLabel: string;
  onPay: () => void;
  /** Disables the CTA while a payment is in flight. */
  busy?: boolean;
  ctaLabel: string;
}

/** Groups digits in fours: 4111111111111111 → 4111 1111 1111 1111. */
export function formatCardNumber(text: string): string {
  const cleaned = text.replace(/\s+/g, '').replace(/[^0-9]/gi, '');
  const parts: string[] = [];
  for (let i = 0; i < cleaned.length; i += 4) {
    parts.push(cleaned.substring(i, i + 4));
  }
  return parts.length > 0 ? parts.join(' ') : cleaned;
}

/** Inserts the slash once the month is complete: 1225 → 12/25. */
export function formatCardExpiry(text: string): string {
  const cleaned = text.replace(/[^0-9]/g, '');
  if (cleaned.length >= 2) {
    return `${cleaned.slice(0, 2)}/${cleaned.slice(2, 4)}`;
  }
  return cleaned;
}

export default function CardDetailsSheet({
  visible,
  onClose,
  cardNumber,
  onChangeCardNumber,
  cardExpiry,
  onChangeCardExpiry,
  cardCvv,
  onChangeCardCvv,
  cardName,
  onChangeCardName,
  amountLabel,
  onPay,
  busy,
  ctaLabel,
}: CardDetailsSheetProps) {
  const numberRef = useRef<TextInput>(null);
  const expiryRef = useRef<TextInput>(null);
  const cvvRef = useRef<TextInput>(null);
  const nameRef = useRef<TextInput>(null);

  // Focus is driven by `visible`, NOT by autoFocus.
  //
  // BottomSheet always renders its children and merely slides them off-screen,
  // so an `autoFocus` here fired the moment the HOST SCREEN mounted — throwing
  // up the numeric keypad on arrival at checkout while this sheet was still
  // closed and invisible. Focusing on open (and blurring on close) ties the
  // keyboard to the sheet actually being on screen.
  useEffect(() => {
    if (!visible) {
      numberRef.current?.blur();
      return;
    }
    // After the open animation has started, so the field is on screen by the
    // time the keyboard animates up.
    const t = setTimeout(() => numberRef.current?.focus(), 240);
    return () => clearTimeout(t);
  }, [visible]);

  // Mirrors the registry's card validation, purely to gate the button — the
  // authoritative check still runs in the payment flow.
  const canPay = useMemo(() => {
    const digits = cardNumber.replace(/\s/g, '');
    return (
      digits.length >= 12 &&
      /^\d{2}\/\d{2}$/.test(cardExpiry) &&
      cardCvv.length >= 3 &&
      cardName.trim().length > 0
    );
  }, [cardNumber, cardExpiry, cardCvv, cardName]);

  return (
    <BottomSheet isVisible={visible} onClose={onClose} title="Card details" snapPoints={[85]}>
      <View style={styles.body}>
        <View style={styles.inputContainer}>
          <CreditCard size={rs.ms(18)} color={COLORS.mutedText} style={styles.inputIcon} />
          <TextInput
            ref={numberRef}
            style={styles.textInput}
            placeholder="Card number"
            placeholderTextColor={COLORS.mutedText}
            keyboardType="numeric"
            maxLength={19}
            value={cardNumber}
            returnKeyType="next"
            onChangeText={(text) => {
              const formatted = formatCardNumber(text);
              onChangeCardNumber(formatted);
              // Most cards are 16 digits — hop to expiry so the user isn't
              // hunting for the next field.
              if (formatted.replace(/\s/g, '').length === 16) expiryRef.current?.focus();
            }}
          />
        </View>

        <View style={styles.rowInputs}>
          <View style={[styles.inputContainer, { flex: 1 }]}>
            <TextInput
              ref={expiryRef}
              style={styles.textInput}
              placeholder="MM/YY"
              placeholderTextColor={COLORS.mutedText}
              keyboardType="numeric"
              maxLength={5}
              value={cardExpiry}
              returnKeyType="next"
              onChangeText={(text) => {
                const formatted = formatCardExpiry(text);
                onChangeCardExpiry(formatted);
                if (formatted.length === 5) cvvRef.current?.focus();
              }}
            />
          </View>
          <View style={[styles.inputContainer, { flex: 1 }]}>
            <TextInput
              ref={cvvRef}
              style={styles.textInput}
              placeholder="CVV"
              placeholderTextColor={COLORS.mutedText}
              keyboardType="numeric"
              secureTextEntry
              maxLength={4}
              value={cardCvv}
              returnKeyType="next"
              onChangeText={onChangeCardCvv}
            />
          </View>
        </View>

        <View style={styles.inputContainer}>
          <TextInput
            ref={nameRef}
            style={styles.textInput}
            placeholder="Name on card"
            placeholderTextColor={COLORS.mutedText}
            autoCapitalize="words"
            value={cardName}
            returnKeyType="done"
            onChangeText={onChangeCardName}
            onSubmitEditing={() => canPay && !busy && onPay()}
          />
        </View>

        <View style={styles.secureRow}>
          <Lock size={rs.ms(12)} color={COLORS.mutedText} />
          <Text style={styles.secureText}>
            Card details go straight to Razorpay. Revelis never stores them.
          </Text>
        </View>

        <GradientButton
          title={busy ? ctaLabel : `${ctaLabel} · ${amountLabel}`}
          onPress={onPay}
          size="lg"
          holo
          shimmer
          disabled={!canPay || busy}
        />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: {
    gap: SPACING.md,
    paddingBottom: SPACING.sm,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.appBlack,
    borderRadius: RADIUS.card - 10,
    borderWidth: 1,
    borderColor: COLORS.stroke,
    paddingHorizontal: SPACING.md,
    height: rs.ms(52),
  },
  inputIcon: {
    marginRight: SPACING.sm,
  },
  textInput: {
    flex: 1,
    ...TYPOGRAPHY.body,
    color: COLORS.textPrimary,
    height: '100%',
  },
  rowInputs: {
    flexDirection: 'row',
    gap: SPACING.md,
  },
  secureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  secureText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.mutedText,
    flex: 1,
  },
});
