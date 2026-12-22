export type Locale =
  | 'en-IN'
  | 'en-US'
  | 'en-GB'
  | 'en-CA'
  | 'en-AU'
  | 'gu-IN'
  | 'hi-IN'
  | 'ar-AE'
  | 'de-DE'
  | 'fr-FR'
  | 'nl-NL'
  | 'es-ES';

export const DEFAULT_LOCALE: Locale = 'en-IN';

export const SUPPORTED_LOCALES: readonly Locale[] = [
  'en-IN',
  'en-US',
  'en-GB',
  'en-CA',
  'en-AU',
  'gu-IN',
  'hi-IN',
  'ar-AE',
  'de-DE',
  'fr-FR',
  'nl-NL',
  'es-ES',
] as const;

export const LOCALE_LABELS: Record<Locale, string> = {
  'en-IN': 'English (India)',
  'en-US': 'English (US)',
  'en-GB': 'English (UK)',
  'en-CA': 'English (Canada)',
  'en-AU': 'English (Australia)',
  'gu-IN': 'Gujarati',
  'hi-IN': 'Hindi',
  'ar-AE': 'Arabic (UAE)',
  'de-DE': 'Deutsch',
  'fr-FR': 'Francais',
  'nl-NL': 'Nederlands',
  'es-ES': 'Espanol',
};

export const RTL_LOCALES: readonly Locale[] = ['ar-AE'] as const;

export type TranslationKeys = typeof import('./en-IN').default;
export type TranslationKey = keyof TranslationKeys;

type TranslationModule = { default: Record<string, string> };

const translationCache = new Map<Locale, Record<string, string>>();

async function loadTranslation(locale: Locale): Promise<Record<string, string>> {
  const cached = translationCache.get(locale);
  if (cached) return cached;

  let mod: TranslationModule;
  switch (locale) {
    case 'en-IN':
      mod = await import('./en-IN');
      break;
    case 'hi-IN':
      mod = await import('./hi-IN');
      break;
    case 'gu-IN':
      mod = await import('./gu-IN');
      break;
    default:
      mod = await import('./en-IN');
      break;
  }

  translationCache.set(locale, mod.default);
  return mod.default;
}

let currentLocale: Locale = DEFAULT_LOCALE;
let currentTranslations: Record<string, string> = {};
let initialized = false;

export async function initI18n(locale?: Locale): Promise<void> {
  currentLocale = locale ?? DEFAULT_LOCALE;
  currentTranslations = await loadTranslation(currentLocale);
  initialized = true;
}

export function getTranslation(key: string, params?: Record<string, string | number>): string {
  if (!initialized) {
    return key;
  }

  let value = currentTranslations[key] ?? key;

  if (params) {
    Object.entries(params).forEach(([paramKey, paramValue]) => {
      value = value.replace(new RegExp(`\\{\\{${paramKey}\\}\\}`, 'g'), String(paramValue));
    });
  }

  return value;
}

export function t(key: string, params?: Record<string, string | number>): string {
  return getTranslation(key, params);
}

export function getCurrentLocale(): Locale {
  return currentLocale;
}

export function isRTL(): boolean {
  return RTL_LOCALES.includes(currentLocale);
}

// React hook (requires useState/useCallback from consumer)
export function createUseTranslation() {
  return {
    t,
    locale: currentLocale,
    isRTL: isRTL(),
    setLocale: async (locale: Locale) => {
      await initI18n(locale);
    },
  };
}
