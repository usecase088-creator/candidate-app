import { useEffect, useRef } from 'react';
import { Easing, type SharedValue, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

/** Half a breath: 4 s in, 4 s out. Slow enough to feel calm. */
const BREATH_MS = 4000;
const SETTLE_MS = 400;

/**
 * One slow breath for a decorative glow: 0 -> 1 -> 0 the first time the screen is on show, then still for good.
 * An endless loop keeps the phone drawing 60 frames a second on a screen nobody touches (measured 2026-12-25: 590
 * frames in 10 s on Home). Leaving the screen settles it; Reduce Motion never starts it.
 */
export function useBreathOnce(onShow: boolean): SharedValue<number> {
  const reduceMotion = useReducedMotion();
  const breath = useSharedValue(0);
  const started = useRef(false);
  useEffect(() => {
    if (reduceMotion || !onShow) {
      if (started.current) breath.set(withTiming(0, { duration: SETTLE_MS }));
      return;
    }
    if (started.current) return;
    started.current = true;
    breath.set(withRepeat(withTiming(1, { duration: BREATH_MS, easing: Easing.inOut(Easing.sin) }), 2, true));
  }, [breath, onShow, reduceMotion]);
  return breath;
}
