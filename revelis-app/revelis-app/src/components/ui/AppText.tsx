// Drop-in replacements for RN's `Text` / `TextInput` that bound how far the
// user's OS font-size preference can stretch the UI.
//
// Why this exists: the layout has fixed-height pills, bars and a 52pt hero.
// Android's font-size setting reaches 2.0x on stock and higher on some OEM
// skins; iOS Dynamic Type reaches ~3.1x with accessibility sizes. Unbounded,
// those multiply every fontSize and overflow the containers holding them —
// text clips, buttons grow past the screen, rows collide.
//
// `maxFontSizeMultiplier` caps that multiplier while still honouring the
// preference up to the cap. This is deliberately NOT `allowFontScaling={false}`,
// which ignores the setting outright and is a real accessibility regression for
// anyone who needs larger text.
//
// The cap is applied BEFORE `{...props}` so any individual call site can still
// opt out or choose its own ceiling.
//
// Import `Text` / `TextInput` from here rather than from 'react-native'. The
// device-size axis is separate and handled by `rs.fs()` in @/lib/responsive.

import React from 'react';
import {
  Text as RNText,
  TextInput as RNTextInput,
  type TextProps,
  type TextInputProps,
} from 'react-native';
import { MAX_FONT_SCALE } from '@/lib/responsive';

// Both are forwardRef so `useRef<TextInput>(null)` + `.focus()` keep working —
// several screens drive focus imperatively (OTP boxes, checkout email, wallet
// amount), and a plain function component would silently swallow the ref.
export const Text = React.forwardRef<RNText, TextProps>((props, ref) => (
  <RNText ref={ref} maxFontSizeMultiplier={MAX_FONT_SCALE} {...props} />
));
Text.displayName = 'Text';

export const TextInput = React.forwardRef<RNTextInput, TextInputProps>((props, ref) => (
  <RNTextInput ref={ref} maxFontSizeMultiplier={MAX_FONT_SCALE} {...props} />
));
TextInput.displayName = 'TextInput';

// Same-name type aliases so existing `useRef<TextInput>` / `React.ElementRef`
// annotations resolve against the underlying RN instance type. TypeScript
// permits a value and a type to share a name, which keeps these true drop-in
// replacements — no call site has to learn a second identifier.
export type Text = RNText;
export type TextInput = RNTextInput;

export type { TextProps, TextInputProps };
