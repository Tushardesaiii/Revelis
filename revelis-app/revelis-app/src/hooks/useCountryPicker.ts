import { useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react';
import {
  buildBrowseSections,
  filterCountries,
  loadRecentIsos,
  pushRecentIso,
  type CountrySection,
} from '@/lib/countryPicker';

/**
 * All state/logic for the country picker sheet, kept out of the view.
 *
 * `query` drives the TextInput synchronously (so typing never feels laggy) while
 * a deferred copy feeds the expensive filtering/section rebuild — React keeps the
 * input responsive and de-prioritises the list work, so fast typing can't cause a
 * re-render storm.
 */
export function useCountryPicker(visible: boolean) {
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const [recentIsos, setRecentIsos] = useState<string[]>([]);

  // Refresh recents each time the sheet opens; reset the query on close.
  useEffect(() => {
    if (visible) {
      let alive = true;
      loadRecentIsos().then((isos) => alive && setRecentIsos(isos));
      return () => {
        alive = false;
      };
    }
    setQuery('');
  }, [visible]);

  const searching = deferredQuery.trim().length > 0;

  const sections = useMemo<CountrySection[]>(() => {
    if (searching) {
      // Flat, ranked results — no Recent/Suggested, no A–Z headers.
      return [{ key: 'results', title: '', data: filterCountries(deferredQuery) }];
    }
    return buildBrowseSections(recentIsos);
  }, [searching, deferredQuery, recentIsos]);

  // `query` is the live value; `searching` reflects the deferred value, so the two
  // can differ for a frame. Use the live value to decide clear-button visibility.
  const hasQuery = query.trim().length > 0;

  const registerRecent = useCallback((iso: string) => {
    pushRecentIso(iso).then(setRecentIsos);
  }, []);

  return { query, setQuery, hasQuery, searching, sections, registerRecent };
}
