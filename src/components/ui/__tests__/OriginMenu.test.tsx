// Client UI round (Dec 2026, "origin-aware menu"): a menu grows out of the button that opened it (scale 0.9 -> 1 and
// fade, 250 ms smooth-out; close 150 ms back toward the same corner), not out of nowhere.
import { act } from 'react';

import { fireEvent, renderWithProviders, screen } from '@/test/render';

import { menuPlacement, OriginMenu } from '../OriginMenu';

let mockReduceMotion = false;
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  ...jest.requireActual('react-native-reanimated'),
  useReducedMotion: () => mockReduceMotion,
}));
jest.mock('@/lib/haptics', () => ({ haptic: jest.fn() }));

const advance = async (ms: number) => {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
};

const window = { width: 360, height: 800 };

beforeEach(() => {
  mockReduceMotion = false;
  jest.useFakeTimers();
});
afterEach(() => jest.useRealTimers());

describe('menuPlacement', () => {
  it('a trigger on the right: the menu hangs from its right edge and grows from the top-right', () => {
    const p = menuPlacement({ x: 300, y: 60, width: 44, height: 44 }, 220, 120, window);
    expect(p).toMatchObject({ right: 360 - 344, top: 60 + 44 + 4, origin: 'top right' });
  });

  it('a trigger on the left: from its left edge, growing from the top-left', () => {
    const p = menuPlacement({ x: 16, y: 60, width: 44, height: 44 }, 220, 120, window);
    expect(p).toMatchObject({ left: 16, top: 108, origin: 'top left' });
  });

  it('no room below: the menu opens upward and grows from the bottom corner', () => {
    const p = menuPlacement({ x: 300, y: 740, width: 44, height: 44 }, 220, 120, window);
    expect(p).toMatchObject({ top: 740 - 4 - 120, origin: 'bottom right' });
  });
});

describe('OriginMenu', () => {
  const anchor = { x: 300, y: 60, width: 44, height: 44 };

  it('opens from 0.9 scale and transparent to full size, origin at the trigger corner', async () => {
    await renderWithProviders(
      <OriginMenu
        testID="m"
        anchor={anchor}
        onClose={() => {}}
        items={[{ key: 'share', label: 'Share', onPress: () => {} }]}
      />,
    );
    const panel = screen.getByTestId('m.panel');
    expect(panel).toHaveAnimatedStyle({ opacity: 0, transform: [{ scale: 0.9 }] });
    await advance(260);
    expect(panel).toHaveAnimatedStyle({ opacity: 1, transform: [{ scale: 1 }] });
  });

  it('an item closes the menu first (150 ms), then runs', async () => {
    const onClose = jest.fn();
    const onShare = jest.fn();
    await renderWithProviders(
      <OriginMenu
        testID="m"
        anchor={anchor}
        onClose={onClose}
        items={[{ key: 'share', label: 'Share', onPress: onShare }]}
      />,
    );
    await advance(260);
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Share' }));
    expect(onShare).not.toHaveBeenCalled();
    await advance(160);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onShare).toHaveBeenCalledTimes(1);
  });

  it('a tap outside closes it', async () => {
    const onClose = jest.fn();
    await renderWithProviders(
      <OriginMenu
        testID="m"
        anchor={anchor}
        onClose={onClose}
        items={[{ key: 'a', label: 'A', onPress: () => {} }]}
      />,
    );
    await fireEvent.press(screen.getByTestId('m.backdrop'));
    await advance(160);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('Reduce Motion: shown and hidden at once', async () => {
    mockReduceMotion = true;
    const onClose = jest.fn();
    await renderWithProviders(
      <OriginMenu
        testID="m"
        anchor={anchor}
        onClose={onClose}
        items={[{ key: 'a', label: 'A', onPress: () => {} }]}
      />,
    );
    await advance(16);
    expect(screen.getByTestId('m.panel')).toHaveAnimatedStyle({ opacity: 1, transform: [{ scale: 1 }] });
    await fireEvent.press(screen.getByTestId('m.backdrop'));
    await advance(16);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
