// Trust indicators — a quiet, three-line reassurance block (no badges/chips).
// Static, presentational; safe to reuse on any checkout surface.

import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { ShieldCheck, Lock, RefreshCw } from 'lucide-react-native';
import { COLORS, TYPOGRAPHY, FONTS, SPACING } from '@/constants/theme';
import * as rs from '@/lib/responsive';

const LINES = [
  { Icon: Lock, label: 'Secured with 256-bit SSL encryption' },
  { Icon: ShieldCheck, label: 'PCI-DSS compliant payments' },
  { Icon: RefreshCw, label: 'Easy refunds, straight to your source' },
] as const;

export function TrustBadges() {
  return (
    <View
      style={styles.wrap}
      accessibilityRole="text"
      accessibilityLabel="Secured with 256-bit SSL encryption, PCI-DSS compliant payments, easy refunds"
    >
      {LINES.map(({ Icon, label }) => (
        <View key={label} style={styles.line}>
          <Icon size={rs.ms(12)} color={COLORS.mutedText} />
          <Text style={styles.text}>{label}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: rs.ms(6) },
  line: { flexDirection: 'row', alignItems: 'center', gap: rs.ms(6) },
  text: { ...TYPOGRAPHY.caption, fontFamily: FONTS.regular, color: COLORS.mutedText },
});

export default TrustBadges;
