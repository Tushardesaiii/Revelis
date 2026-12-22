// Logic layer for the country-code picker — pure filtering/grouping plus the
// small amount of persistence (recents) and device signals (suggested) it needs.
// Kept free of any React/UI so the sheet component stays a thin view.

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Localization from 'expo-localization';
import { COUNTRIES, type Country } from '@/constants/countries';

// A row can carry a synthetic key so the same country can appear in more than one
// section (e.g. Recent + its alphabet group) without colliding SectionList keys.
export type PickerItem = Country & { _k?: string };

export interface CountrySection {
  key: string;
  title: string;
  data: PickerItem[];
}

const RECENTS_KEY = 'revelis.recentCountryIsos.v1';
const MAX_RECENTS = 5;

// A small curated "frequently used" set for the Suggested rail (India-first for
// this app's audience, then the common international corridors).
export const POPULAR_ISOS = ['IN', 'US', 'GB', 'AE', 'CA', 'AU', 'SG'];

const BY_ISO = new Map(COUNTRIES.map((c) => [c.iso, c] as const));

export function isoToCountry(iso: string): Country | undefined {
  return BY_ISO.get(iso.toUpperCase());
}

/* ── Recents (persisted) ─────────────────────────────────────────────────── */

export async function loadRecentIsos(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(RECENTS_KEY);
    if (!raw) return [];
    const arr: unknown = JSON.parse(raw);
    return Array.isArray(arr)
      ? (arr.filter((x) => typeof x === 'string' && BY_ISO.has(x)) as string[]).slice(0, MAX_RECENTS)
      : [];
  } catch {
    return [];
  }
}

/** Move `iso` to the front of the recents list and persist. Returns the new list. */
export async function pushRecentIso(iso: string): Promise<string[]> {
  try {
    const current = await loadRecentIsos();
    const next = [iso, ...current.filter((x) => x !== iso)].slice(0, MAX_RECENTS);
    await AsyncStorage.setItem(RECENTS_KEY, JSON.stringify(next));
    return next;
  } catch {
    return [];
  }
}

/* ── Device signals ──────────────────────────────────────────────────────── */

/** The user's country from their device locale, if we can map it. */
export function deviceCountry(): Country | undefined {
  try {
    const region = Localization.getLocales?.()[0]?.regionCode;
    if (region) return isoToCountry(region);
  } catch {
    /* locale unavailable — fall through */
  }
  return undefined;
}

/* ── Filtering ───────────────────────────────────────────────────────────── */

/**
 * Rank countries against a query. Matches a country name, its ISO code, or a
 * CLEAN dial code ("+91" / "91") — never punctuated text, so "-91" won't surface
 * India. Lower score = better; results are stable-sorted by score then name.
 */
export function filterCountries(query: string): Country[] {
  const raw = query.trim();
  if (!raw) return COUNTRIES;

  const lower = raw.toLowerCase();
  const isDial = /^\+?\d+$/.test(raw);
  const dial = isDial ? raw.replace(/\D/g, '') : '';

  const scored: { c: Country; score: number }[] = [];
  for (const c of COUNTRIES) {
    const name = c.name.toLowerCase();
    let score = -1;
    if (isDial) {
      if (c.dial === dial) score = 0;
      else if (c.dial.startsWith(dial)) score = 1;
    } else if (name === lower) score = 0;
    else if (c.iso.toLowerCase() === lower) score = 0;
    else if (name.startsWith(lower)) score = 1;
    else if (name.includes(lower)) score = 2;

    if (score >= 0) scored.push({ c, score });
  }
  scored.sort((a, b) => {
    if (a.score !== b.score) return a.score - b.score;
    if (isDial && a.c.dial.length !== b.c.dial.length) return a.c.dial.length - b.c.dial.length;
    return a.c.name.localeCompare(b.c.name);
  });
  return scored.map((s) => s.c);
}

/* ── Alphabetical sections (static — computed once) ──────────────────────── */

export const ALPHA_SECTIONS: CountrySection[] = (() => {
  const groups = new Map<string, Country[]>();
  for (const c of COUNTRIES) {
    const letter = c.name[0].toUpperCase();
    const bucket = groups.get(letter);
    if (bucket) bucket.push(c);
    else groups.set(letter, [c]);
  }
  return [...groups.keys()]
    .sort()
    .map((letter) => ({ key: letter, title: letter, data: groups.get(letter)! }));
})();

/**
 * Build the full section list for the "browse" state (not searching):
 * Recent → Suggested → A…Z. Recents/suggested are de-duplicated against each
 * other and carry synthetic keys so they don't clash with the alphabet groups.
 */
export function buildBrowseSections(recentIsos: string[]): CountrySection[] {
  const out: CountrySection[] = [];

  const recents: PickerItem[] = recentIsos
    .map((iso) => isoToCountry(iso))
    .filter((c): c is Country => !!c)
    .map((c) => ({ ...c, _k: `recent-${c.iso}` }));
  if (recents.length) out.push({ key: 'recent', title: 'Recent', data: recents });

  const suggestedIsos = [...new Set([deviceCountry()?.iso, ...POPULAR_ISOS].filter(Boolean) as string[])]
    .filter((iso) => !recentIsos.includes(iso))
    .slice(0, 5);
  const suggested: PickerItem[] = suggestedIsos
    .map((iso) => isoToCountry(iso))
    .filter((c): c is Country => !!c)
    .map((c) => ({ ...c, _k: `suggested-${c.iso}` }));
  if (suggested.length) out.push({ key: 'suggested', title: 'Suggested', data: suggested });

  return [...out, ...ALPHA_SECTIONS];
}
