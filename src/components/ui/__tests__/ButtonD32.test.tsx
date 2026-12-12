import { StyleSheet } from 'react-native';

import { haptic } from '@/lib/haptics';
import { colors, fonts, fontSizes, radius, shadows } from '@/theme/tokens';
import { fireEvent, renderWithProviders, screen } from '@/test/render';

import { Button } from '../Button';

jest.mock('@/lib/haptics', () => ({ haptic: jest.fn() }));

const flat = (s: unknown) => StyleSheet.flatten(s as never) ?? {};
afterEach(() => jest.clearAllMocks());

// D32 button: three sizes, radius 12, 15/600 label, loading keeps the width, disabled is a muted fill (not a ghost),
// fullWidth={false} really hugs, press feedback through PressableScale, haptic by meaning.
describe('Button (D32)', () => {
  it('hugs its label when fullWidth is false (was a no-op: the "← Back" ghost buttons stretched and centred)', async () => {
    await renderWithProviders(
      <Button testID="b" label="Back" fullWidth={false} variant="ghost" onPress={() => {}} />,
    );
    expect(flat(screen.getByTestId('b').props.style).alignSelf).toBe('flex-start');
  });

  it.each([
    ['start', 'flex-start'],
    ['center', 'center'],
    ['stretch', 'stretch'],
  ] as const)('align=%s sets alignSelf %s (R2 issue 1: centred empty-state actions)', async (align, self) => {
    await renderWithProviders(
      <Button testID="b" label="Go" fullWidth={false} align={align} onPress={() => {}} />,
    );
    expect(flat(screen.getByTestId('b').props.style).alignSelf).toBe(self);
  });

  it('stretches by default', async () => {
    await renderWithProviders(<Button testID="b" label="Go" onPress={() => {}} />);
    expect(flat(screen.getByTestId('b').props.style).alignSelf).toBe('stretch');
  });

  it.each([
    ['lg', 48],
    ['md', 44],
    ['sm', 36],
  ] as const)('size %s is %i tall, radius 12, never a fixed height', async (size, h) => {
    await renderWithProviders(<Button testID="b" label="Go" size={size} onPress={() => {}} />);
    const s = flat(screen.getByTestId('b').props.style);
    expect(s.minHeight).toBe(h);
    expect(s.height).toBeUndefined();
    expect(s.borderRadius).toBe(radius.md);
  });

  it('label is the D33 button text style (14 semibold, capped at 1.3x)', async () => {
    await renderWithProviders(<Button testID="b" label="Apply now" onPress={() => {}} />);
    const label = screen.getByText('Apply now');
    expect(flat(label.props.style)).toMatchObject({
      fontSize: fontSizes.base.fontSize,
      fontFamily: fonts.semibold,
    });
    expect(label).toHaveProp('maxFontSizeMultiplier', 1.3);
  });

  it('secondary is a tonal fill with no border', async () => {
    await renderWithProviders(<Button testID="b" label="Go" variant="secondary" onPress={() => {}} />);
    const s = flat(screen.getByTestId('b').props.style);
    // Was surface2 (1.02:1 on the canvas, invisible). R2 issue 2: the darker tonal `fill`.
    expect(s.backgroundColor).toBe(colors.fill);
    expect(s.borderWidth).toBeUndefined();
  });

  it('destructiveText is red text on nothing', async () => {
    await renderWithProviders(
      <Button testID="b" label="Delete account" variant="destructiveText" onPress={() => {}} />,
    );
    expect(flat(screen.getByTestId('b').props.style).backgroundColor).toBe('transparent');
    expect(flat(screen.getByText('Delete account').props.style).color).toBe(colors.errorText);
  });

  it('keeps its width while loading: the label stays mounted but invisible, the spinner is centred', async () => {
    await renderWithProviders(<Button testID="b" label="Sign in" loading onPress={() => {}} />);
    expect(screen.getByTestId('b.spinner')).toBeOnTheScreen();
    expect(flat(screen.getByTestId('b.content').props.style).opacity).toBe(0);
  });

  it('disabled is a muted fill with muted text, not a faded button', async () => {
    await renderWithProviders(<Button testID="b" label="Go" disabled onPress={() => {}} />);
    const s = flat(screen.getByTestId('b').props.style);
    expect(s.backgroundColor).toBe(colors.muted);
    expect(s.opacity ?? 1).toBe(1);
    expect(flat(screen.getByText('Go').props.style).color).toBe(colors.mutedForeground);
  });

  it('fires the requested haptic on press and none by default', async () => {
    await renderWithProviders(
      <>
        <Button testID="a" label="Apply" haptic="medium" onPress={() => {}} />
        <Button testID="b" label="Back" onPress={() => {}} />
      </>,
    );
    await fireEvent.press(screen.getByTestId('a'));
    expect(haptic).toHaveBeenCalledWith('medium');
    await fireEvent.press(screen.getByTestId('b'));
    expect(haptic).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['sm', 36, 6],
    ['md', 44, 2],
    ['lg', 48, 0],
  ] as const)(
    'R3 #11: %s (%d pt) pads its touch area to 48 with a vertical hitSlop of %d',
    async (size, h, slop) => {
      await renderWithProviders(<Button testID="b" label="Go" size={size} onPress={() => {}} />);
      expect(screen.getByTestId('b').props.hitSlop).toEqual({ top: slop, bottom: slop });
      expect(h + 2 * slop).toBeGreaterThanOrEqual(48);
    },
  );

  it('keeps a caller hitSlop', async () => {
    await renderWithProviders(<Button testID="b" label="Go" size="sm" hitSlop={10} onPress={() => {}} />);
    expect(screen.getByTestId('b').props.hitSlop).toBe(10);
  });

  it('can show a leading icon', async () => {
    await renderWithProviders(
      <Button
        testID="b"
        label="Save job"
        icon={{ ios: 'bookmark', android: 'bookmark' }}
        onPress={() => {}}
      />,
    );
    expect(screen.getByTestId('b.icon')).toBeOnTheScreen();
  });
});

// Client review 2026-12-12 (points 3/12): filled buttons were flat; the website's buttons carry shadow-soft.
describe('Button depth', () => {
  it.each(['primary', 'brand', 'gradient', 'destructive'] as const)('%s has the soft shadow', async (variant) => {
    await renderWithProviders(<Button testID="b" label="Go" variant={variant} onPress={() => {}} />);
    expect(flat(screen.getByTestId('b').props.style).boxShadow).toBe(shadows.soft);
  });

  it.each(['ghost', 'destructiveText'] as const)('text-only %s has no shadow', async (variant) => {
    await renderWithProviders(<Button testID="b" label="Go" variant={variant} onPress={() => {}} />);
    expect(flat(screen.getByTestId('b').props.style).boxShadow).toBeUndefined();
  });

  it('a disabled (muted) button has no shadow', async () => {
    await renderWithProviders(<Button testID="b" label="Go" disabled onPress={() => {}} />);
    expect(flat(screen.getByTestId('b').props.style).boxShadow).toBeUndefined();
  });
});

// Round 3 review: the website's signup buttons have an amber sparkle and a trailing arrow (auth.tsx:520, 658-660).
describe('Button icons', () => {
  const SPARK = { ios: 'sparkles', android: 'auto_awesome', web: 'auto_awesome' } as const;
  const ARROW = { ios: 'arrow.right', android: 'arrow_forward', web: 'arrow_forward' } as const;

  it('the leading icon can take its own colour; it defaults to the label colour', async () => {
    await renderWithProviders(
      <>
        <Button testID="a" label="Create" variant="gradient" icon={SPARK} iconColor="warning" onPress={() => {}} />
        <Button testID="b" label="Create" variant="gradient" icon={SPARK} onPress={() => {}} />
      </>,
    );
    expect(screen.getByTestId('a.icon')).toHaveProp('tintColor', colors.warning);
    expect(screen.getByTestId('b.icon')).toHaveProp('tintColor', colors.primaryForeground);
  });

  it('draws a trailing icon after the label', async () => {
    await renderWithProviders(<Button testID="c" label="Send OTP" trailingIcon={ARROW} onPress={() => {}} />);
    const content = screen.getByTestId('c.content');
    const trailing = screen.getByTestId('c.trailingIcon');
    expect(trailing).toHaveProp('tintColor', colors.primaryForeground);
    const kids = content.children as unknown[];
    expect(kids[kids.length - 1]).toBe(trailing);
  });
});
