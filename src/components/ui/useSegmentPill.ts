// The pill behind the active part of a segmented control (status tabs, My jobs parts). Client UI round (Dec 2026,
// "tab pill glide"): on a tap the front edge moves first and the back edge catches up, so the pill stretches and
// settles (transitions.dev "Tabs sliding"). Client 2026-12-21 (swipe): while a finger drags the list (useSegmentSwipe)
// the pill follows it between the two parts, then glides the rest of the way or springs back. Reduce Motion: it jumps.
import { useEffect } from 'react';
import { type SharedValue, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

export type PillBox = { x: number; width: number };

/** The edge in the direction of travel is quick, the other one catches up. */
export const PILL_LEAD = { damping: 14, stiffness: 180, mass: 1 } as const;
export const PILL_TRAIL = { damping: 20, stiffness: 120, mass: 1 } as const;

type Edges = { left: number; right: number };

/** The pill between part `index` and its neighbour, `fraction` of the way (past the ends: shifted by that share). */
export function draggedPill(
  boxes: readonly (PillBox | undefined)[],
  index: number,
  fraction: number,
): Edges | null {
  'worklet';
  const a = boxes[index];
  if (!a) return null;
  const b = boxes[fraction > 0 ? index + 1 : index - 1];
  if (!b) return { left: a.x + fraction * a.width, right: a.x + a.width + fraction * a.width };
  const t = Math.min(1, Math.abs(fraction));
  return { left: a.x + (b.x - a.x) * t, right: a.x + a.width + (b.x + b.width - a.x - a.width) * t };
}

type Options = {
  /** One box per part, in order, once measured. */
  boxes: readonly (PillBox | undefined)[];
  index: number;
  reduceMotion: boolean;
  /** From useSegmentSwipe; the pill tracks it. */
  drag?: SharedValue<number>;
};

export function useSegmentPill({ boxes, index, reduceMotion, drag }: Options) {
  const left = useSharedValue(0);
  const right = useSharedValue(0);
  const shown = useSharedValue(0);
  const boxesSv = useSharedValue<readonly (PillBox | undefined)[]>([]);
  const indexSv = useSharedValue(index);
  const active = boxes[index];

  useEffect(() => {
    boxesSv.set(boxes);
  }, [boxes, boxesSv]);

  useEffect(() => {
    if (!active) return;
    const l = active.x;
    const r = active.x + active.width;
    if (shown.get() === 0 || reduceMotion) {
      left.set(l);
      right.set(r);
      shown.set(1);
      indexSv.set(index);
      drag?.set(0);
      return;
    }
    // A swipe brought us here: start the glide where the finger left the pill, then let it go.
    const f = drag?.get() ?? 0;
    if (f !== 0) {
      const from = draggedPill(boxes, indexSv.get(), f);
      if (from) {
        left.set(from.left);
        right.set(from.right);
      }
      drag?.set(0);
    }
    indexSv.set(index);
    const forward = l > left.get();
    left.set(withSpring(l, forward ? PILL_TRAIL : PILL_LEAD));
    right.set(withSpring(r, forward ? PILL_LEAD : PILL_TRAIL));
    // `boxes` is read only when a swipe hands over; the glide itself follows the active box.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, index, reduceMotion, left, right, shown, indexSv, drag]);

  return useAnimatedStyle(() => {
    const f = drag?.get() ?? 0;
    if (f !== 0) {
      const pulled = draggedPill(boxesSv.get(), indexSv.get(), f);
      if (pulled)
        return { left: pulled.left, width: Math.max(0, pulled.right - pulled.left), opacity: shown.get() };
    }
    return { left: left.get(), width: Math.max(0, right.get() - left.get()), opacity: shown.get() };
  });
}
