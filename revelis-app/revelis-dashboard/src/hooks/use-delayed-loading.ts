"use client";

// Anti-flicker loading gate (mirrors the revelis-app hook).
//
// Waits `delay` ms before showing a skeleton — so fast/cached loads never flash
// one — and keeps it visible at least `minVisible` ms once shown, so it never
// strobes off the instant data lands. Pass a query's `isLoading` (no cached
// data), NOT `isFetching`, so background refetches keep existing content.

import { useEffect, useRef, useState } from "react";

interface Options {
  delay?: number;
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
      hideTimer = setTimeout(() => setVisible(false), Math.max(0, minVisible - elapsed));
    }

    return () => {
      if (showTimer) clearTimeout(showTimer);
      if (hideTimer) clearTimeout(hideTimer);
    };
  }, [loading, delay, minVisible]);

  return visible;
}

export default useDelayedLoading;
