// Shared visual rendering for a story's text/sticker layers — used by both
// the editor (wrapped in a draggable gesture) and the viewer (static), so a
// posted story always looks exactly like it did while being created.

import React from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { SPACING, FONTS } from '@/constants/theme';
import type { StoryTextElement, StoryStickerElement } from '@/types';
import * as rs from '@/lib/responsive';

const isLight = (hex: string) => {
  const c = hex.replace('#', '');
  if (c.length !== 6) return true;
  const r = parseInt(c.slice(0, 2), 16), g = parseInt(c.slice(2, 4), 16), b = parseInt(c.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 150;
};

export function TextElementView({ el }: { el: StoryTextElement }) {
  const bgStyle =
    el.background === 'pill'
      ? { backgroundColor: 'rgba(0,0,0,0.45)', paddingHorizontal: SPACING.md, paddingVertical: rs.ms(6), borderRadius: rs.ms(999) }
      : el.background === 'solid'
      ? { backgroundColor: el.color, paddingHorizontal: SPACING.md, paddingVertical: rs.ms(6), borderRadius: rs.ms(10) }
      : null;
  const textColor = el.background === 'solid' ? (isLight(el.color) ? '#000' : '#fff') : el.color;
  return (
    <View style={bgStyle}>
      <Text
        style={{
          fontFamily: el.fontWeight === '600' ? FONTS.semiBold : el.fontWeight === '500' ? FONTS.medium : FONTS.regular,
          fontSize: rs.fs(26),
          color: textColor,
          textAlign: el.align,
          textShadowColor: el.background === 'none' ? 'rgba(0,0,0,0.6)' : 'transparent',
          textShadowOffset: { width: 0, height: rs.ms(1) },
          textShadowRadius: 6,
        }}
      >
        {el.text}
      </Text>
    </View>
  );
}

export function StickerElementView({ el }: { el: StoryStickerElement }) {
  return <Text style={{ fontSize: rs.fs(44) }}>{el.emoji}</Text>;
}
