import { useEffect, useState } from 'react';
import {
  Easing,
  runOnJS,
  useAnimatedReaction,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

const COUNT_MS = 800;

/** "1,240" → { n: 1240, rest: '', grouped: true }; "6 yrs" → { n: 6, rest: ' yrs' }; "₹20–30 LPA" or "—" → null. */
export function leadingNumber(value: string): { n: number; rest: string; grouped: boolean } | null {
  const m = /^(\d[\d,]*)(.*)$/s.exec(value);
  if (!m) return null;
  const n = Number(m[1].replace(/,/g, ''));
  if (!Number.isFinite(n)) return null;
  return { n, rest: m[2], grouped: m[1].includes(',') };
}

/** The text for `shown` on its way to `value`, in the same shape (Indian digit grouping when the value had commas). */
export function countUpText(value: string, shown: number): string {
  const parsed = leadingNumber(value);
  if (!parsed) return value;
  const rounded = Math.round(shown);
  const digits = parsed.grouped ? rounded.toLocaleString('en-IN') : String(rounded);
  return `${digits}${parsed.rest}`;
}

/**
 * Profile redesign: a stat's leading number counts up from 0 once, on mount (800 ms ease-out). A value with no leading
 * number (a salary range, a dash) is returned as it is. Reduce Motion: the value at once. The animation ends on the
 * exact text it was given, so nothing is ever left half-counted.
 */
export function useCountUp(value: string): string {
  const reduceMotion = useReducedMotion();
  const target = leadingNumber(value)?.n ?? null;
  const animate = target !== null && target > 0 && !reduceMotion;
  const progress = useSharedValue(animate ? 0 : (target ?? 0));
  // The number on its way up; null once finished (or never animated), which shows the given text exactly.
  const [shown, setShown] = useState<number | null>(animate ? 0 : null);

  useEffect(() => {
    if (!animate || target === null) return;
    const finish = () => setShown(null);
    progress.set(0);
    progress.set(
      withTiming(target, { duration: COUNT_MS, easing: Easing.out(Easing.cubic) }, (finished) => {
        if (finished) runOnJS(finish)();
      }),
    );
  }, [animate, target, value, progress]);

  useAnimatedReaction(
    () => Math.round(progress.get()),
    (now, before) => {
      if (animate && now !== before) runOnJS(setShown)(now);
    },
    [animate],
  );

  return !animate || shown === null ? value : countUpText(value, shown);
}
