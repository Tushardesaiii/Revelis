import React from 'react';
import { ScrollView, StyleSheet, View, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { COLORS, SPACING } from '@/theme';
import { Txt } from './Txt';

interface ScreenProps {
  children: React.ReactNode;
  title?: string;
  /** Custom left header node — replaces the title text when provided. */
  left?: React.ReactNode;
  right?: React.ReactNode;
  scroll?: boolean;
  contentStyle?: ViewStyle;
  /** Extra bottom padding so content clears the tab bar. */
  tabBarInset?: boolean;
}

/** Standard black-canvas screen with a large title header. */
export function Screen({
  children,
  title,
  left,
  right,
  scroll = true,
  contentStyle,
  tabBarInset = true,
}: ScreenProps) {
  const insets = useSafeAreaInsets();
  const bottomPad = (tabBarInset ? 90 : 0) + insets.bottom + SPACING.xl;

  const header = title || left || right ? (
    <View style={styles.header}>
      <View style={styles.headerText}>
        {left ?? (title ? <Txt variant="title">{title}</Txt> : null)}
      </View>
      {right}
    </View>
  ) : null;

  if (!scroll) {
    return (
      <View style={[styles.root, { paddingTop: insets.top + SPACING.sm }]}>
        {header}
        <View style={[styles.body, { paddingBottom: bottomPad }, contentStyle]}>{children}</View>
      </View>
    );
  }

  return (
    <View style={[styles.root, { paddingTop: insets.top + SPACING.sm }]}>
      {header}
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.body, { paddingBottom: bottomPad }, contentStyle]}
      >
        {children}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.appBlack },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.lg,
    gap: SPACING.md,
  },
  headerText: { flex: 1, gap: 2 },
  body: { paddingHorizontal: SPACING.xl, gap: SPACING.lg },
});
