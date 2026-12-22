import React from 'react';
import { Image, type ImageProps, type ImageContentFit } from 'expo-image';
import type { StyleProp, ImageStyle } from 'react-native';

interface CachedImageProps extends Omit<ImageProps, 'source' | 'contentFit'> {
  /** Remote URI (or undefined while loading). Accepts the same shape our feed
   *  mappers already produce: a proxied URL string. */
  uri?: string;
  style?: StyleProp<ImageStyle>;
  /** Defaults to 'cover', matching React Native <Image>'s default fill. */
  contentFit?: ImageContentFit;
}

/**
 * Drop-in replacement for React Native's <Image> for REMOTE feed/ticket images.
 *
 * Built on `expo-image`, which — unlike RN's <Image> — keeps a memory + disk
 * cache, decodes off the JS thread, and recycles bitmaps as views scroll out of
 * view. That removes the per-scroll decode/re-download cost and the memory
 * pressure that made image-heavy screens jank and freeze. Same visual result:
 * `contentFit` defaults to 'cover' just like RN's default.
 */
export function CachedImage({ uri, style, contentFit = 'cover', transition = 150, ...rest }: CachedImageProps) {
  return (
    <Image
      source={uri ? { uri } : undefined}
      style={style}
      contentFit={contentFit}
      // Memory + disk so a poster decoded once stays instant on the next scroll
      // pass or revisit — the main scroll-smoothness win.
      cachePolicy="memory-disk"
      transition={transition}
      {...rest}
    />
  );
}

export default CachedImage;
