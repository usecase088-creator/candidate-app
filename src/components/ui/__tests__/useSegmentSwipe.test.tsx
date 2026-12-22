// Client 2026-12-21 ("Hold and drag", Naukri): a sideways swipe on a list moves its segmented control. The gesture
// handler's test utils drive the pan; the hook decides where the release lands and what the pill tracks meanwhile.
import { act } from 'react';
import { Dimensions, Text, View } from 'react-native';
import { GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import {
  createGestureController,
  fireGestureHandler,
  getByGestureTestId,
} from 'react-native-gesture-handler/jest-utils';
import Animated, { getAnimatedStyle, useAnimatedStyle } from 'react-native-reanimated';

import { haptic } from '@/lib/haptics';
import { render, screen, waitFor } from '@/test/render';

import { SWIPE, swipeTarget, useSegmentSwipe } from '../useSegmentSwipe';

jest.mock('@/lib/haptics', () => ({ haptic: jest.fn() }));

const WIDTH = Dimensions.get('window').width;

function Harness({
  index,
  enabled = true,
  onChange,
  onOverflow,
}: {
  index: number;
  enabled?: boolean;
  onChange: (i: number) => void;
  onOverflow?: (d: -1 | 1) => void;
}) {
  const swipe = useSegmentSwipe({ count: 3, index, onChange, onOverflow, enabled, testID: 'seg.swipe' });
  // The drag, readable as a style: 100 + drag * 100.
  const probe = useAnimatedStyle(() => ({ width: 100 + swipe.drag.get() * 100 }));
  return (
    <GestureHandlerRootView>
      <GestureDetector gesture={swipe.gesture}>
        <View testID="seg.list">
          <Text>list</Text>
        </View>
      </GestureDetector>
      <Animated.View testID="seg.drag" style={probe} />
    </GestureHandlerRootView>
  );
}

/** A whole swipe: down, move, release. Inside act so the animated style and the runOnJS hop are flushed. */
const pan = (translationX: number, velocityX = 0) =>
  act(() => {
    fireGestureHandler(getByGestureTestId('seg.swipe'), [
      { translationX: 0, velocityX: 0 },
      { translationX, velocityX },
      { translationX, velocityX },
    ]);
  });

/** A finger still on the screen (createGestureController), each step flushed. */
function finger(id: string) {
  const c = createGestureController(id);
  const step =
    <T extends unknown[]>(fn: (...a: T) => void) =>
    (...a: T) =>
      act(() => fn(...a));
  return {
    begin: step(c.begin.bind(c)),
    activate: step(c.activate.bind(c)),
    update: step(c.update.bind(c)),
    end: step(c.end.bind(c)),
  };
}

const widthOf = (id: string) =>
  (getAnimatedStyle as unknown as (n: unknown) => { width: number })(screen.getByTestId(id)).width;

beforeEach(() => jest.clearAllMocks());

describe('swipeTarget', () => {
  it('moves on past 30% of the width or a 500 pt/s flick, else stays', () => {
    expect(swipeTarget(1, 0.31, 0)).toBe(2);
    expect(swipeTarget(1, 0.1, 600)).toBe(2);
    expect(swipeTarget(1, -0.31, 0)).toBe(0);
    expect(swipeTarget(1, -0.1, -600)).toBe(0);
    expect(swipeTarget(1, 0.29, 499)).toBe(1);
    expect(swipeTarget(2, 0.5, 0)).toBe(3); // past the end: the parent's turn
  });
});

describe('useSegmentSwipe', () => {
  it('a long swipe to the left moves to the next part, with the selection haptic', async () => {
    const onChange = jest.fn();
    await render(<Harness index={0} onChange={onChange} />);
    await pan(-WIDTH * 0.4);
    // The UI-thread callback reaches React through runOnJS (a microtask in Jest).
    await waitFor(() => expect(onChange).toHaveBeenCalledWith(1));
    expect(haptic).toHaveBeenCalledWith('selection');
  });

  it('a short swipe stays put and the drag springs back to 0', async () => {
    const onChange = jest.fn();
    await render(<Harness index={1} onChange={onChange} />);
    await pan(-WIDTH * 0.1);
    await waitFor(() => expect(widthOf('seg.drag')).toBeCloseTo(100, 1));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('a quick flick to the right moves to the previous part', async () => {
    const onChange = jest.fn();
    await render(<Harness index={1} onChange={onChange} />);
    await pan(WIDTH * 0.05, SWIPE.velocity + 100);
    await waitFor(() => expect(onChange).toHaveBeenCalledWith(0));
  });

  it('the drag follows the finger as a share of the width', async () => {
    await render(<Harness index={1} onChange={jest.fn()} />);
    const f = finger('seg.swipe');
    await f.begin();
    await f.activate({ translationX: 0 });
    await f.update({ translationX: -WIDTH / 2 });
    expect(screen.getByTestId('seg.drag')).toHaveAnimatedStyle({ width: 150 });
    await f.update({ translationX: WIDTH / 4 });
    expect(screen.getByTestId('seg.drag')).toHaveAnimatedStyle({ width: 75 });
    await f.end({ translationX: WIDTH / 4, velocityX: 0 });
  });

  it('past the last part: a quarter of the pull shows, and the parent hears onOverflow', async () => {
    const onChange = jest.fn();
    const onOverflow = jest.fn();
    await render(<Harness index={2} onChange={onChange} onOverflow={onOverflow} />);
    const f = finger('seg.swipe');
    await f.begin();
    await f.activate({ translationX: 0 });
    await f.update({ translationX: -WIDTH * 0.4 });
    expect(screen.getByTestId('seg.drag')).toHaveAnimatedStyle({ width: 100 + 0.4 * SWIPE.resist * 100 });
    await f.end({ translationX: -WIDTH * 0.4, velocityX: 0 });
    await waitFor(() => expect(onOverflow).toHaveBeenCalledWith(1));
    expect(onChange).not.toHaveBeenCalled();
    await waitFor(() => expect(widthOf('seg.drag')).toBeCloseTo(100, 1));
  });

  it('disabled: nothing happens', async () => {
    const onChange = jest.fn();
    await render(<Harness index={0} enabled={false} onChange={onChange} />);
    await pan(-WIDTH * 0.6);
    await new Promise((r) => setTimeout(r, 0));
    expect(onChange).not.toHaveBeenCalled();
  });
});
