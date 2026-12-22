// Client 2026-12-21 ("naukri app reference"): a hint that rotates every 2 s through suggestions, as a decorative
// overlay on an empty search field. The old text slides up and fades, the next slides in from below; with Reduce
// Motion the text simply changes.
import { act } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

import { getAnimatedStyle } from 'react-native-reanimated';

import { renderWithProviders, screen } from '@/test/render';
import { colors, fonts, fontSizes } from '@/theme/tokens';

import { ROTATE_MS, RotatingPlaceholder, SWAP_MS } from '../RotatingPlaceholder';

let mockReduceMotion = false;
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  ...jest.requireActual('react-native-reanimated'),
  useReducedMotion: () => mockReduceMotion,
}));

const advance = async (ms: number) => {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
};

let appStateHandler: ((s: AppStateStatus) => void) | null = null;
beforeEach(() => {
  mockReduceMotion = false;
  appStateHandler = null;
  jest.useFakeTimers();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, handler) => {
    appStateHandler = handler as (s: AppStateStatus) => void;
    return { remove: jest.fn() };
  });
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const three = ["Try 'Staff Nurse'", "Try 'Cardiologist'", "Try 'Radiology'"];
// The hint is hidden from assistive tech on purpose, so RNTL leaves it out of the default queries.
const hidden = { includeHiddenElements: true } as const;
const text = () => screen.getByTestId('hint.text', hidden);

describe('RotatingPlaceholder', () => {
  it('shows the first suggestion in the placeholder colour and the input font, hidden from assistive tech', async () => {
    await renderWithProviders(<RotatingPlaceholder testID="hint" suggestions={three} />);
    const wrap = screen.getByTestId('hint', hidden);
    expect(wrap.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(wrap.props.accessibilityElementsHidden).toBe(true);
    expect(wrap.props.pointerEvents).toBe('none');
    expect(text()).toHaveTextContent("Try 'Staff Nurse'");
    expect(text().props.numberOfLines).toBe(1);
    expect(text().props.maxFontSizeMultiplier).toBe(1.5);
    expect(text()).toHaveStyle({
      color: colors.placeholder,
      fontFamily: fonts.regular,
      fontSize: fontSizes.base.fontSize,
    });
  });

  it('moves on every 2 s: the old text slides up and fades, the next comes in from below, 250 ms in all', async () => {
    await renderWithProviders(<RotatingPlaceholder testID="hint" suggestions={three} />);
    expect(ROTATE_MS).toBe(2000);
    expect(SWAP_MS).toBe(250);
    await advance(ROTATE_MS - 10);
    expect(text()).toHaveTextContent("Try 'Staff Nurse'");
    // The exit half: still the old text, on its way up and out.
    await advance(10 + SWAP_MS / 4);
    expect(text()).toHaveTextContent("Try 'Staff Nurse'");
    // Reanimated's jest helper is typed for web as `() => void`; the native build takes the element.
    const readStyle = getAnimatedStyle as unknown as (
      el: ReturnType<typeof text>,
    ) => { opacity?: number; transform?: { translateY?: number }[] };
    const mid = readStyle(text());
    expect(mid.opacity ?? 1).toBeLessThan(1);
    expect(mid.transform?.[0]?.translateY ?? 0).toBeLessThan(0);
    // The swap, then the entry half.
    await advance(SWAP_MS / 4 + 5);
    expect(text()).toHaveTextContent("Try 'Cardiologist'");
    await advance(SWAP_MS);
    expect(text()).toHaveAnimatedStyle({ opacity: 1, transform: [{ translateY: 0 }] });
    // Round and round.
    await advance(ROTATE_MS + SWAP_MS);
    expect(text()).toHaveTextContent("Try 'Radiology'");
    await advance(ROTATE_MS + SWAP_MS);
    expect(text()).toHaveTextContent("Try 'Staff Nurse'");
  });

  it('a custom interval', async () => {
    await renderWithProviders(<RotatingPlaceholder testID="hint" suggestions={three} intervalMs={500} />);
    await advance(500 + SWAP_MS);
    expect(text()).toHaveTextContent("Try 'Cardiologist'");
  });

  it('Reduce Motion: the text changes in place, no slide', async () => {
    mockReduceMotion = true;
    await renderWithProviders(<RotatingPlaceholder testID="hint" suggestions={three} />);
    await advance(ROTATE_MS + 1);
    expect(text()).toHaveTextContent("Try 'Cardiologist'");
    expect(text()).toHaveAnimatedStyle({ opacity: 1, transform: [{ translateY: 0 }] });
  });

  it('paused: stays on the current suggestion; resumes where it was', async () => {
    const r = await renderWithProviders(<RotatingPlaceholder testID="hint" suggestions={three} paused />);
    await advance(3 * ROTATE_MS);
    expect(text()).toHaveTextContent("Try 'Staff Nurse'");
    await r.rerender(<RotatingPlaceholder testID="hint" suggestions={three} />);
    await advance(ROTATE_MS + SWAP_MS);
    expect(text()).toHaveTextContent("Try 'Cardiologist'");
    await r.rerender(<RotatingPlaceholder testID="hint" suggestions={three} paused />);
    await advance(3 * ROTATE_MS);
    expect(text()).toHaveTextContent("Try 'Cardiologist'");
  });

  it('hidden: draws nothing (the field has text or focus) but keeps its place in the list', async () => {
    const r = await renderWithProviders(<RotatingPlaceholder testID="hint" suggestions={three} />);
    await advance(ROTATE_MS + SWAP_MS);
    await r.rerender(<RotatingPlaceholder testID="hint" suggestions={three} hidden />);
    expect(screen.queryByTestId('hint', hidden)).toBeNull();
    await advance(3 * ROTATE_MS);
    await r.rerender(<RotatingPlaceholder testID="hint" suggestions={three} />);
    expect(text()).toHaveTextContent("Try 'Cardiologist'");
  });

  it('stops while the app is in the background and goes on when it is active again', async () => {
    await renderWithProviders(<RotatingPlaceholder testID="hint" suggestions={three} />);
    expect(appStateHandler).not.toBeNull();
    act(() => appStateHandler?.('background'));
    await advance(3 * ROTATE_MS);
    expect(text()).toHaveTextContent("Try 'Staff Nurse'");
    act(() => appStateHandler?.('active'));
    await advance(ROTATE_MS + SWAP_MS);
    expect(text()).toHaveTextContent("Try 'Cardiologist'");
  });

  it('one suggestion: shown, never rotated; none: nothing drawn', async () => {
    const r = await renderWithProviders(<RotatingPlaceholder testID="hint" suggestions={['Only']} />);
    await advance(3 * ROTATE_MS);
    expect(text()).toHaveTextContent('Only');
    await r.rerender(<RotatingPlaceholder testID="hint" suggestions={[]} />);
    expect(screen.queryByTestId('hint', hidden)).toBeNull();
  });

  it('a shorter list later: the position wraps instead of showing nothing', async () => {
    const r = await renderWithProviders(<RotatingPlaceholder testID="hint" suggestions={three} />);
    await advance(2 * (ROTATE_MS + SWAP_MS));
    expect(text()).toHaveTextContent("Try 'Radiology'");
    await r.rerender(<RotatingPlaceholder testID="hint" suggestions={three.slice(0, 2)} />);
    expect(text().props.children).toBeTruthy();
  });
});
