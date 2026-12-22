// Client UI round (Dec 2026, "tab pill glide"): a soft brand pill sits behind the active status tab and glides to the
// next one; its front edge moves first and the back catches up, so it stretches and settles (transitions.dev "Tabs
// sliding"). Reduce Motion: it jumps.
import { act } from 'react';
import { getAnimatedStyle, makeMutable } from 'react-native-reanimated';

import { fireEvent, renderWithProviders, screen } from '@/test/render';

import { APPLIED_TABS, TABS, type Tab } from '../../logic/status';
import { StatusTabs } from '../StatusTabs';

let mockReduceMotion = false;
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  ...jest.requireActual('react-native-reanimated'),
  useReducedMotion: () => mockReduceMotion,
}));
jest.mock('@/lib/haptics', () => ({ haptic: jest.fn() }));

const counts = Object.fromEntries(TABS.map((t) => [t, 1])) as Record<Tab, number>;
const WIDTH = 90;

const advance = async (ms: number) => {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
};

/** Every tab on the bar (My jobs > Applied has no "Interview Scheduled" tab: Interviews is its own part) is 90 wide, side by side from x = 16. */
async function layOut() {
  for (const [i, t] of APPLIED_TABS.entries()) {
    const slug = t.toLowerCase().replace(/\s+/g, '-');
    await fireEvent(screen.getByTestId(`applications.tab.${slug}`), 'layout', {
      nativeEvent: { layout: { x: 16 + i * (WIDTH + 4), y: 0, width: WIDTH, height: 44 } },
    });
  }
}

const pill = () => screen.getByTestId('applications.tabs.pill');
/** The pill's current animated box (Reanimated's test helper is typed without its argument). */
const readStyle = getAnimatedStyle as unknown as (node: unknown) => unknown;
const pillBox = () => readStyle(pill()) as { left: number; width: number };

beforeEach(() => {
  mockReduceMotion = false;
  jest.useFakeTimers();
});
afterEach(() => jest.useRealTimers());

describe('StatusTabs pill glide', () => {
  it('sits behind the active tab once the tabs are measured', async () => {
    await renderWithProviders(<StatusTabs value="All" counts={counts} onChange={() => {}} />);
    await layOut();
    await advance(50);
    expect(pill()).toHaveAnimatedStyle({ left: 16, width: WIDTH, opacity: 1 });
  });

  it('glides to the new tab: the front edge leads so the pill stretches, then settles on the tab', async () => {
    const { rerender } = await renderWithProviders(
      <StatusTabs value="All" counts={counts} onChange={() => {}} />,
    );
    await layOut();
    await advance(50);
    await rerender(<StatusTabs value="Reviewed" counts={counts} onChange={() => {}} />);
    await advance(80);
    const mid = pillBox();
    expect(mid.width).toBeGreaterThan(WIDTH + 1);
    expect(mid.left).toBeGreaterThan(16);
    await advance(2000);
    expect(pill()).toHaveAnimatedStyle({ left: 16 + 2 * (WIDTH + 4), width: WIDTH });
  });

  it('Reduce Motion: the pill moves at once', async () => {
    mockReduceMotion = true;
    const { rerender } = await renderWithProviders(
      <StatusTabs value="All" counts={counts} onChange={() => {}} />,
    );
    await layOut();
    await rerender(<StatusTabs value="Reviewed" counts={counts} onChange={() => {}} />);
    await advance(16);
    expect(pill()).toHaveAnimatedStyle({ left: 16 + 2 * (WIDTH + 4), width: WIDTH });
  });

  it('the active label turns brand at once and the tab reports itself selected', async () => {
    const onChange = jest.fn();
    await renderWithProviders(<StatusTabs value="Applied" counts={counts} onChange={onChange} />);
    expect(screen.getByTestId('applications.tab.applied').props.accessibilityState.selected).toBe(true);
    await fireEvent.press(screen.getByTestId('applications.tab.reviewed'));
    expect(onChange).toHaveBeenCalledWith('Reviewed');
  });

  // Client 2026-12-21 (swipe): the list's drag moves the pill with the finger, then it glides the rest of the way.
  it('follows a swipe halfway to the next tab, then settles on it when the tab changes', async () => {
    const drag = makeMutable(0);
    const { rerender } = await renderWithProviders(
      <StatusTabs value="All" counts={counts} onChange={() => {}} drag={drag} />,
    );
    await layOut();
    await advance(50);
    await act(async () => {
      drag.set(0.5);
    });
    expect(pill()).toHaveAnimatedStyle({ left: 16 + (WIDTH + 4) / 2, width: WIDTH });
    await rerender(<StatusTabs value="Applied" counts={counts} onChange={() => {}} drag={drag} />);
    await advance(2000);
    expect(drag.get()).toBe(0);
    expect(pill()).toHaveAnimatedStyle({ left: 16 + (WIDTH + 4), width: WIDTH });
  });

  it('past "All" (nothing before it) the pill only shifts by the resisted pull', async () => {
    const drag = makeMutable(0);
    await renderWithProviders(<StatusTabs value="All" counts={counts} onChange={() => {}} drag={drag} />);
    await layOut();
    await advance(50);
    await act(async () => {
      drag.set(-0.1);
    });
    expect(pill()).toHaveAnimatedStyle({ left: 16 - 0.1 * WIDTH, width: WIDTH });
  });
});
