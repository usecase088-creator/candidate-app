import { StyleSheet } from 'react-native';

import { colors, fonts } from '@/theme/tokens';
import { renderWithProviders, screen } from '@/test/render';

import { AppText, type TextVariant } from '../Text';

const flat = (s: unknown) => StyleSheet.flatten(s as never) ?? {};

// D33 type ramp: the candidate website's own sizes on a phone (measured 2026-12-09 at 412 px: job title 14/600,
// hospital and meta 12, pills 11, body 14, section titles 18, page titles 20-24, hero 25.6). The client found the
// D32 ramp (platform-guide sizes, 1-2 pt larger) "too large, not minimal like the website". Caps unchanged.
const RAMP: Record<TextVariant, { fontSize: number; lineHeight: number; fontFamily: string; cap: number }> = {
  display: { fontSize: 26, lineHeight: 32, fontFamily: fonts.semibold, cap: 1.4 },
  title: { fontSize: 20, lineHeight: 26, fontFamily: fonts.semibold, cap: 1.4 },
  heading: { fontSize: 17, lineHeight: 22, fontFamily: fonts.semibold, cap: 1.5 },
  rowTitle: { fontSize: 14, lineHeight: 20, fontFamily: fonts.semibold, cap: 1.5 },
  body: { fontSize: 14, lineHeight: 20, fontFamily: fonts.regular, cap: 2 },
  secondary: { fontSize: 12, lineHeight: 16, fontFamily: fonts.regular, cap: 2 },
  label: { fontSize: 13, lineHeight: 18, fontFamily: fonts.medium, cap: 1.3 },
  caption: { fontSize: 11, lineHeight: 14, fontFamily: fonts.medium, cap: 1.3 },
  button: { fontSize: 14, lineHeight: 20, fontFamily: fonts.semibold, cap: 1.3 },
};

describe('AppText ramp (D33, website parity)', () => {
  it.each(Object.entries(RAMP))('%s has its size, weight and font-scale cap', async (variant, want) => {
    await renderWithProviders(
      <AppText testID="t" variant={variant as TextVariant}>
        x
      </AppText>,
    );
    const el = screen.getByTestId('t');
    expect(flat(el.props.style)).toMatchObject({
      fontSize: want.fontSize,
      lineHeight: want.lineHeight,
      fontFamily: want.fontFamily,
      color: colors.foreground,
    });
    expect(el).toHaveProp('maxFontSizeMultiplier', want.cap);
  });

  it('defaults to body', async () => {
    await renderWithProviders(<AppText testID="t">x</AppText>);
    expect(flat(screen.getByTestId('t').props.style)).toMatchObject({ fontSize: 14, lineHeight: 20 });
  });

  it('tightens the tracking of display and title only', async () => {
    await renderWithProviders(
      <>
        <AppText testID="d" variant="display">
          x
        </AppText>
        <AppText testID="h" variant="heading">
          x
        </AppText>
      </>,
    );
    expect(flat(screen.getByTestId('d').props.style).letterSpacing).toBeLessThan(0);
    expect(flat(screen.getByTestId('h').props.style).letterSpacing).toBeUndefined();
  });

  it('display, title and heading are headers for screen readers; rows and body are not', async () => {
    await renderWithProviders(
      <>
        <AppText variant="title">Saved jobs</AppText>
        <AppText variant="rowTitle">Staff Nurse</AppText>
      </>,
    );
    expect(screen.getByRole('header', { name: 'Saved jobs' })).toBeOnTheScreen();
    expect(screen.queryByRole('header', { name: 'Staff Nurse' })).toBeNull();
  });

  it('tabular lines up digits (salary, counts, dates, OTP)', async () => {
    await renderWithProviders(
      <AppText testID="t" tabular>
        ₹3–4.5 LPA
      </AppText>,
    );
    expect(flat(screen.getByTestId('t').props.style).fontVariant).toEqual(['tabular-nums']);
  });

  it('a caller can still override the cap, the weight and the colour', async () => {
    await renderWithProviders(
      <AppText testID="t" variant="body" weight="bold" color="mutedForeground" maxFontSizeMultiplier={1.1}>
        x
      </AppText>,
    );
    const el = screen.getByTestId('t');
    expect(flat(el.props.style)).toMatchObject({ fontFamily: fonts.bold, color: colors.mutedForeground });
    expect(el).toHaveProp('maxFontSizeMultiplier', 1.1);
  });
});
