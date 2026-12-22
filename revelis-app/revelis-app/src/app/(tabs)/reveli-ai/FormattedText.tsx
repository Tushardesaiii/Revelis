import React from 'react';
import { View, StyleSheet, TextStyle } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { FONTS } from '@/constants/theme';
import * as rs from '@/lib/responsive';

interface FormattedTextProps {
  text: string;
  style: TextStyle;
}

function renderInline(text: string, baseStyle: TextStyle, keyPrefix: string) {
  const segments = text.split(/(\*\*[^*]+\*\*)/g).filter((s) => s.length > 0);
  return segments.map((segment, i) => {
    if (segment.startsWith('**') && segment.endsWith('**') && segment.length > 4) {
      return (
        <Text key={`${keyPrefix}-b-${i}`} style={[baseStyle, styles.bold]}>
          {segment.slice(2, -2)}
        </Text>
      );
    }
    return (
      <Text key={`${keyPrefix}-t-${i}`} style={baseStyle}>
        {segment}
      </Text>
    );
  });
}

// Lightweight markdown renderer for AI replies — supports **bold** and
// "- "/"1. " lists only (the backend system prompt constrains Gemini to this
// subset), so pulling in a full markdown library isn't worth it.
export default function FormattedText({ text, style }: FormattedTextProps) {
  const lines = text.split('\n');
  const blocks: React.ReactNode[] = [];
  let listBuffer: { marker: string; content: string }[] = [];

  const flushList = (key: string) => {
    if (!listBuffer.length) return;
    blocks.push(
      <View key={`list-${key}`} style={styles.list}>
        {listBuffer.map((item, idx) => (
          <View key={idx} style={styles.listRow}>
            <Text style={[style, styles.marker]}>{item.marker}</Text>
            <Text style={[style, styles.listContent]}>
              {renderInline(item.content, style, `${key}-${idx}`)}
            </Text>
          </View>
        ))}
      </View>,
    );
    listBuffer = [];
  };

  lines.forEach((line, i) => {
    const bulletMatch = line.match(/^\s*[-*]\s+(.*)/);
    const numberedMatch = line.match(/^\s*(\d+)\.\s+(.*)/);

    if (bulletMatch) {
      listBuffer.push({ marker: '•', content: bulletMatch[1] });
      return;
    }
    if (numberedMatch) {
      listBuffer.push({ marker: `${numberedMatch[1]}.`, content: numberedMatch[2] });
      return;
    }

    flushList(`${i}`);

    if (line.trim().length === 0) {
      blocks.push(<View key={`sp-${i}`} style={styles.spacer} />);
      return;
    }

    blocks.push(
      <Text key={`p-${i}`} style={style}>
        {renderInline(line, style, `p-${i}`)}
      </Text>,
    );
  });

  flushList('end');

  return <>{blocks}</>;
}

const styles = StyleSheet.create({
  bold: {
    fontFamily: FONTS.semiBold,
  },
  list: {
    marginVertical: rs.ms(2),
  },
  listRow: {
    flexDirection: 'row',
    marginBottom: rs.ms(4),
  },
  marker: {
    marginRight: rs.ms(8),
  },
  listContent: {
    flex: 1,
  },
  spacer: {
    height: rs.ms(6),
  },
});
