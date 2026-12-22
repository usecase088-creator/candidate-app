// Client 2026-12-21 ("Hold and drag feature is not there", Naukri): a horizontal swipe on a list moves its segmented
// control (My jobs: Saved · Applied · Interviews; Applied: the status tabs) to the next or previous part. The pan
// activates after 12 pt sideways and fails after 8 pt up or down, so vertical scrolling and pull-to-refresh are never
// caught. `drag` follows the finger (a fraction of the screen width, positive toward the next part; a quarter of the
// movement past the first or last part) and is what the control's pill tracks (useSegmentPill). A release past 30% of
// the width, or faster than 500 pt/s, moves on; otherwise the finger's offset springs back. Past the ends the parent
// hears `onOverflow` (Applied's status tabs hand over to the My jobs parts). Callbacks run on the UI thread.
import { useEffect } from 'react';
import { useWindowDimensions } from 'react-native';
import { type PanGesture, usePanGesture } from 'react-native-gesture-handler';
import { runOnJS, type SharedValue, useSharedValue, withSpring } from 'react-native-reanimated';

import { haptic } from '@/lib/haptics';
import { motion } from '@/theme/tokens';

export const SWIPE = {
  /** Share of the width the finger must travel before the release moves on. */
  distance: 0.3,
  /** pt/s: a flick shorter than that still moves on. */
  velocity: 500,
  activeOffsetX: 12,
  failOffsetY: 8,
  /** How much of the movement past the first or last part the pill shows. */
  resist: 0.25,
} as const;

/** Where a released swipe lands: `index`, a neighbour, or one past the ends (the parent's turn). */
export function swipeTarget(index: number, fraction: number, velocity: number): number {
  'worklet';
  if (fraction > SWIPE.distance || velocity > SWIPE.velocity) return index + 1;
  if (fraction < -SWIPE.distance || velocity < -SWIPE.velocity) return index - 1;
  return index;
}

export type SegmentSwipe = {
  gesture: PanGesture;
  /** -1..1: how far the finger has pulled toward the next (positive) or previous part. 0 at rest. */
  drag: SharedValue<number>;
};

type Options = {
  count: number;
  index: number;
  onChange: (index: number) => void;
  /** A swipe past the first (-1) or last (+1) part. */
  onOverflow?: (direction: -1 | 1) => void;
  enabled?: boolean;
  /** For the gesture test utils (getByGestureTestId). */
  testID?: string;
};

export function useSegmentSwipe({
  count,
  index,
  onChange,
  onOverflow,
  enabled = true,
  testID,
}: Options): SegmentSwipe {
  const { width } = useWindowDimensions();
  const drag = useSharedValue(0);

  // The control's pill resets the drag when it takes over the new part; this covers a parent without a pill.
  useEffect(() => {
    drag.set(0);
  }, [index, drag]);

  const commit = (next: number) => {
    haptic('selection');
    onChange(next);
  };
  const overflow = (direction: -1 | 1) => onOverflow?.(direction);

  const gesture = usePanGesture({
    enabled,
    testID,
    activeOffsetX: [-SWIPE.activeOffsetX, SWIPE.activeOffsetX],
    failOffsetY: [-SWIPE.failOffsetY, SWIPE.failOffsetY],
    onUpdate: (e) => {
      'worklet';
      const f = -e.translationX / width;
      const past = (f < 0 && index === 0) || (f > 0 && index === count - 1);
      drag.set(Math.max(-1, Math.min(1, past ? f * SWIPE.resist : f)));
    },
    onDeactivate: (e) => {
      'worklet';
      const next = e.canceled ? index : swipeTarget(index, -e.translationX / width, -e.velocityX);
      if (next === index) {
        drag.set(withSpring(0, motion.spring));
        return;
      }
      if (next < 0 || next >= count) {
        drag.set(withSpring(0, motion.spring));
        runOnJS(overflow)(next < 0 ? -1 : 1);
        return;
      }
      // The drag stays where the finger left it: the pill starts its glide from there (useSegmentPill).
      runOnJS(commit)(next);
    },
  });

  return { gesture, drag };
}
