// Progressive-enhancement OTP autofill.
//
// Two layers, both optional and completely silent on failure — manual entry is
// always the primary, fully-functional path and nothing here can interrupt it.
//
//   1. Keyboard suggestion (works everywhere, incl. Expo Go, no native module,
//      no permissions): the returned `autofillProps` enable iOS one-time-code
//      autofill (the OS surfaces the OTP above the keyboard) and the Android
//      Autofill `sms-otp` hint. Spread them onto the OTP TextInput.
//
//   2. Auto-read (Android SMS Retriever): an *optional* native retriever can be
//      registered via `registerSmsRetriever()` from a custom dev build (e.g.
//      wrapping react-native-otp-verify). It never requests SMS-read permission.
//      When no retriever is registered (the default, and in Expo Go) this layer
//      is a no-op. A detected code is handed to `onCodeDetected`.
//
// If autofill is unavailable, unsupported, times out, or throws, the user sees
// nothing — no error, popup, or indication that it was attempted.

import { useEffect } from 'react';
import { Platform } from 'react-native';
import type { TextInputProps } from 'react-native';

/** Minimal contract a native SMS-retriever adapter must satisfy. */
export interface SmsRetriever {
  /**
   * Start listening for the verification SMS. Calls `onMessage` with the raw
   * message body when one arrives. Returns a cleanup function (or a promise of
   * one) that stops the listener. May throw / reject — callers swallow it.
   */
  start(onMessage: (message: string) => void): undefined | (() => void) | Promise<undefined | (() => void)>;
}

// Module-level slot. Left null by default so this file never imports a native
// module that may be absent (keeps the bundler happy and Expo Go working).
let registeredRetriever: SmsRetriever | null = null;

/**
 * Register an optional native SMS retriever (call once at app startup in a dev/
 * prod build). Pass null to disable. Safe to never call — autofill degrades to
 * the keyboard-suggestion layer.
 */
export function registerSmsRetriever(retriever: SmsRetriever | null): void {
  registeredRetriever = retriever;
}

/** Pull the first run of `length` digits out of an SMS body. */
export function extractCode(message: string, length: number): string | null {
  if (!message) return null;
  const match = message.match(new RegExp(`(\\d{${length}})`));
  return match ? match[1] : null;
}

export interface UseOtpAutofillOptions {
  /** Expected number of digits. */
  length: number;
  /** Called with the detected code (auto-read layer only). */
  onCodeDetected: (code: string) => void;
  /** Disable the auto-read layer (e.g. while a verification is already in flight). */
  enabled?: boolean;
}

export interface UseOtpAutofillResult {
  /** Spread onto the OTP TextInput to enable OS keyboard suggestion autofill. */
  autofillProps: Partial<TextInputProps>;
}

/**
 * iOS uses `oneTimeCode`; Android uses the `sms-otp` autofill hint. Both are
 * pure TextInput configuration — no permissions, no native module.
 */
const AUTOFILL_PROPS: Partial<TextInputProps> = Platform.select({
  ios: { textContentType: 'oneTimeCode', keyboardType: 'number-pad' },
  android: { autoComplete: 'sms-otp', importantForAutofill: 'yes', keyboardType: 'number-pad' },
  default: { keyboardType: 'number-pad' },
}) as Partial<TextInputProps>;

export function useOtpAutofill({ length, onCodeDetected, enabled = true }: UseOtpAutofillOptions): UseOtpAutofillResult {
  useEffect(() => {
    // Auto-read is Android-only and strictly opt-in via a registered retriever.
    if (!enabled || Platform.OS !== 'android' || !registeredRetriever) return;

    let cancelled = false;
    let cleanup: undefined | (() => void);

    (async () => {
      try {
        const result = registeredRetriever!.start((message) => {
          if (cancelled) return;
          const code = extractCode(message, length);
          if (code) onCodeDetected(code);
        });
        cleanup = (result instanceof Promise ? await result : result) ?? undefined;
      } catch {
        // Silent — manual entry continues unaffected.
      }
    })();

    return () => {
      cancelled = true;
      try {
        cleanup?.();
      } catch {
        // Silent.
      }
    };
  }, [enabled, length, onCodeDetected]);

  return { autofillProps: AUTOFILL_PROPS };
}

export default useOtpAutofill;
