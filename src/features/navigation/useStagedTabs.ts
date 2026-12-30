import { useEffect, useState } from 'react';

/** Home gets this long alone: its first frames and the splash fade. */
export const FIRST_TAB_DELAY_MS = 600;
/** Then one hidden tab at a time, with room between them for a scroll or a tap. */
export const NEXT_TAB_DELAY_MS = 300;

/**
 * How many of the hidden tabs may mount by now: 0 at start, then one more at a time up to `count`. All four at once
 * (D37, so a tab switch is instant) kept the splash up while three screens nobody sees were built: measured on the
 * phone 2026-12-26, production JS: 1.9 s from the app's first commit to the splash hiding, 0.45 s with Home alone.
 * A tab opened before its turn mounts at once (the navigator's own lazy loading).
 */
export function useStagedTabs(count: number, ready: boolean): number {
  const [mounted, setMounted] = useState(0);
  useEffect(() => {
    if (!ready || mounted >= count) return;
    const timer = setTimeout(() => setMounted((n) => n + 1), mounted === 0 ? FIRST_TAB_DELAY_MS : NEXT_TAB_DELAY_MS);
    return () => clearTimeout(timer);
  }, [count, mounted, ready]);
  return mounted;
}
