// Smart loading gate that prevents skeleton "flicker".
//
// Two problems with naively rendering a skeleton whenever `isLoading` is true:
//   1. Fast requests (cached / sub-100ms) flash a skeleton for a single frame,
//      which reads as a glitch.
//   2. A skeleton that appears and vanishes almost instantly is more jarring
//      than no skeleton at all.
//
// `useDelayedLoading` solves both:
//   • It waits `delay` ms before showing the skeleton — so quick loads never
//     show one at all.
//   • Once shown, it keeps the skeleton up for at least `minVisible` ms — so it
//     never strobes off the instant data lands.
//
// Pass it the query's `isLoading` (no cached data yet), NOT `isFetching`, so
// background refetches keep the already-rendered content in place.

import { useEffect, useRef, useState } from 'react';

interface Options {
  /** Wait this long before showing the skeleton (ms). Skips it for fast loads. */
  delay?: number;
  /** Once shown, keep it visible at least this long (ms). */
  minVisible?: number;
}

export function useDelayedLoading(
  loading: boolean,
  { delay = 140, minVisible = 400 }: Options = {},
): boolean {
  const [visible, setVisible] = useState(false);
  const shownAt = useRef(0);
  const visibleRef = useRef(false);

  useEffect(() => {
    visibleRef.current = visible;
  }, [visible]);

  useEffect(() => {
    let showTimer: ReturnType<typeof setTimeout> | undefined;
    let hideTimer: ReturnType<typeof setTimeout> | undefined;

    if (loading) {
      if (!visibleRef.current) {
        showTimer = setTimeout(() => {
          shownAt.current = Date.now();
          setVisible(true);
        }, delay);
      }
    } else if (visibleRef.current) {
      const elapsed = Date.now() - shownAt.current;
      const remaining = Math.max(0, minVisible - elapsed);
      hideTimer = setTimeout(() => setVisible(false), remaining);
    }

    return () => {
      if (showTimer) clearTimeout(showTimer);
      if (hideTimer) clearTimeout(hideTimer);
    };
  }, [loading, delay, minVisible]);

  return visible;
}

export default useDelayedLoading;
