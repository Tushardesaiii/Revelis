// Bank selector for net banking.
//
// Every bank comes from the gateway (see usePaymentMethods) — nothing here is
// hardcoded, because a bank code Razorpay doesn't accept is a payment that fails
// at submit for whoever picks it. Popular banks are surfaced as one-tap tiles
// and the rest are reachable by search, so the full ~45-bank list is available
// without dumping all of it on screen at once.
//
// Presentational: the selected code is owned by the parent screen.

import React, { useMemo, useState } from 'react';
import { View, Pressable, StyleSheet, ActivityIndicator } from 'react-native';
import { Text, TextInput } from '@/components/ui/AppText';
import * as haptics from '@/lib/haptics';
import { Check, Search, X, Landmark, RefreshCcw } from 'lucide-react-native';

import { COLORS, TYPOGRAPHY, SPACING, RADIUS } from '@/constants/theme';
import { POPULAR_BANK_CODES } from '@/lib/payments/methods.catalog';
import type { NetbankingBank } from '@/services/api/payment-methods.api';
import { stripLeadingSpace } from '@/lib/text';
import * as rs from '@/lib/responsive';

interface BankPickerProps {
  /** The gateway's live bank list. */
  banks: NetbankingBank[];
  loading?: boolean;
  /** Surfaced when the list couldn't be fetched — netbanking is unusable then. */
  onRetry?: () => void;
  selected: string;
  onSelect: (code: string) => void;
}

/** How many search results to render before asking the user to narrow down. */
const MAX_RESULTS = 10;

export function BankPicker({ banks, loading, onRetry, selected, onSelect }: BankPickerProps) {
  const [query, setQuery] = useState('');
  const trimmed = query.trim().toLowerCase();

  // Popularity is presentation only — it's an ordering hint filtered against the
  // live list, so a code Razorpay drops simply stops appearing rather than
  // becoming an unpayable tile.
  const popular = useMemo(() => {
    const byCode = new Map(banks.map((b) => [b.code, b]));
    return POPULAR_BANK_CODES.map((code) => byCode.get(code)).filter(
      (b): b is NetbankingBank => !!b,
    );
  }, [banks]);

  const results = useMemo(() => {
    if (!trimmed) return [];
    return banks
      .filter(
        (b) => b.name.toLowerCase().includes(trimmed) || b.code.toLowerCase().includes(trimmed),
      )
      .slice(0, MAX_RESULTS);
  }, [banks, trimmed]);

  const matchCount = useMemo(() => {
    if (!trimmed) return 0;
    return banks.filter(
      (b) => b.name.toLowerCase().includes(trimmed) || b.code.toLowerCase().includes(trimmed),
    ).length;
  }, [banks, trimmed]);

  const selectedBank = banks.find((b) => b.code === selected);
  const selectedIsPopular = popular.some((b) => b.code === selected);

  const pick = (code: string) => {
    haptics.tap();
    onSelect(code);
  };

  if (loading) {
    return (
      <View>
        <Text style={styles.formTitle}>Select Your Bank</Text>
        <View style={styles.stateBox}>
          <ActivityIndicator color={COLORS.textSecondary} />
          <Text style={styles.stateText}>Loading banks…</Text>
        </View>
      </View>
    );
  }

  // No list = nothing submittable. Say so rather than showing a picker that
  // can't produce a valid payment.
  if (banks.length === 0) {
    return (
      <View>
        <Text style={styles.formTitle}>Select Your Bank</Text>
        <View style={styles.stateBox}>
          <Landmark size={rs.ms(22)} color={COLORS.mutedText} />
          <Text style={styles.stateText}>
            Couldn’t load the bank list. Check your connection, or pay by card or UPI instead.
          </Text>
          {onRetry && (
            <Pressable onPress={onRetry} style={styles.retryBtn} accessibilityRole="button">
              <RefreshCcw size={rs.ms(13)} color={COLORS.textPrimary} />
              <Text style={styles.retryText}>Retry</Text>
            </Pressable>
          )}
        </View>
      </View>
    );
  }

  return (
    <View>
      <Text style={styles.formTitle}>Select Your Bank</Text>

      <View style={styles.searchWrap}>
        <Search size={rs.ms(15)} color={COLORS.mutedText} />
        <TextInput
          style={styles.searchInput}
          value={query}
          onChangeText={(t) => setQuery(stripLeadingSpace(t))}
          placeholder={`Search ${banks.length} banks`}
          placeholderTextColor={COLORS.mutedText}
          autoCorrect={false}
          returnKeyType="search"
        />
        {query.length > 0 && (
          <Pressable onPress={() => setQuery('')} hitSlop={10} accessibilityLabel="Clear bank search">
            <X size={rs.ms(15)} color={COLORS.mutedText} />
          </Pressable>
        )}
      </View>

      {trimmed ? (
        results.length === 0 ? (
          <Text style={styles.emptyText}>No bank matches “{query.trim()}”.</Text>
        ) : (
          <View style={styles.resultList}>
            {results.map((bank) => (
              <BankRow
                key={bank.code}
                bank={bank}
                selected={selected === bank.code}
                onPress={() => pick(bank.code)}
              />
            ))}
            {matchCount > results.length && (
              <Text style={styles.emptyText}>
                +{matchCount - results.length} more — keep typing to narrow it down.
              </Text>
            )}
          </View>
        )
      ) : (
        <>
          {popular.length > 0 && (
            <View style={styles.bankGrid}>
              {popular.map((bank) => {
                const isSelected = selected === bank.code;
                return (
                  <Pressable
                    key={bank.code}
                    style={[styles.bankTile, isSelected && styles.bankTileSelected]}
                    onPress={() => pick(bank.code)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: isSelected }}
                    accessibilityLabel={bank.name}
                  >
                    <Text
                      style={[styles.bankTileText, isSelected && styles.bankTileTextSelected]}
                      numberOfLines={2}
                    >
                      {bank.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}

          {/* A bank chosen via search isn't in the tiles above — keep it visible
              once the query is cleared, so the CTA never says "Pay via Bank"
              with no bank in sight. */}
          {selectedBank && !selectedIsPopular && (
            <View style={styles.resultList}>
              <BankRow bank={selectedBank} selected onPress={() => pick(selectedBank.code)} />
            </View>
          )}

          <Text style={styles.hintText}>
            Search above for any of the {banks.length} supported banks.
          </Text>
        </>
      )}
    </View>
  );
}

function BankRow({
  bank,
  selected,
  onPress,
}: {
  bank: NetbankingBank;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      style={[styles.bankRow, selected && styles.bankRowSelected]}
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={bank.name}
    >
      <Text style={[styles.bankRowText, selected && styles.bankTileTextSelected]} numberOfLines={1}>
        {bank.name}
      </Text>
      {selected && <Check size={rs.ms(15)} color={COLORS.neonPink} strokeWidth={3} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  formTitle: {
    ...TYPOGRAPHY.bodySmall,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: SPACING.md,
  },
  stateBox: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    paddingVertical: SPACING.xl,
    paddingHorizontal: SPACING.md,
  },
  stateText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.mutedText,
    textAlign: 'center',
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs.ms(6),
    marginTop: SPACING.xs,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: COLORS.brightStroke,
  },
  retryText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textPrimary,
    fontWeight: '700',
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    paddingHorizontal: SPACING.md,
    height: rs.ms(42),
    borderRadius: RADIUS.card - 6,
    backgroundColor: COLORS.glassCard,
    borderWidth: 1,
    borderColor: COLORS.stroke,
    marginBottom: SPACING.md,
  },
  searchInput: {
    flex: 1,
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textPrimary,
    padding: 0,
  },
  bankGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  bankTile: {
    minWidth: '47%',
    flexGrow: 1,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.card - 6,
    backgroundColor: COLORS.glassCard,
    borderWidth: 1,
    borderColor: COLORS.stroke,
  },
  bankTileSelected: {
    borderColor: COLORS.neonPink,
    backgroundColor: 'rgba(255,0,128,0.1)',
  },
  bankTileText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  bankTileTextSelected: {
    color: COLORS.textPrimary,
  },
  resultList: {
    gap: SPACING.sm,
    marginTop: SPACING.sm,
  },
  bankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.card - 6,
    backgroundColor: COLORS.glassCard,
    borderWidth: 1,
    borderColor: COLORS.stroke,
  },
  bankRowSelected: {
    borderColor: COLORS.neonPink,
    backgroundColor: 'rgba(255,0,128,0.1)',
  },
  bankRowText: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
    fontWeight: '600',
    flex: 1,
  },
  emptyText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.mutedText,
    paddingVertical: SPACING.md,
  },
  hintText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.mutedText,
    marginTop: SPACING.md,
  },
});

export default BankPicker;
