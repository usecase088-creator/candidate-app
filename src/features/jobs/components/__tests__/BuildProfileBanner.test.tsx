// Client review 2026-12-12: the guest "Join 1.2L+" banner was a big white card. The website (routes/index.tsx) shows
// a slim full-width strip: brand-soft gradient, 12-pt title, 11-pt line, 32-pt buttons with 12-pt labels, a sparkle
// on "Create Account" and an arrow after "Build CV" / "Fill the form".
import { StyleSheet } from 'react-native';

import { renderWithProviders, screen } from '@/test/render';

import { BuildProfileBanner } from '../BuildProfileBanner';

const flat = (s: unknown) => StyleSheet.flatten(s as never) ?? {};
const noop = () => undefined;

describe('BuildProfileBanner', () => {
  it('guest: website strip sizes (12-pt title, 11-pt line), sparkle on Create Account, arrow on Build CV', async () => {
    await renderWithProviders(
      <BuildProfileBanner guest onCreateAccount={noop} onBuildCv={noop} onDismiss={noop} />,
    );
    expect(flat(screen.getByText('Join 1.2L+ healthcare professionals on ApronHanger').props.style).fontSize).toBe(12);
    expect(
      flat(screen.getByText(/Create your candidate profile to get verified/).props.style).fontSize,
    ).toBe(11);
    expect(screen.getByTestId('home.banner.signup.icon')).toBeOnTheScreen();
    expect(screen.getByTestId('home.banner.buildCv.arrow')).toBeOnTheScreen();
    for (const id of ['home.banner.signup', 'home.banner.buildCv']) {
      expect(flat(screen.getByTestId(id).props.style).height).toBe(32);
    }
    expect(flat(screen.getByText('Create Account').props.style).fontSize).toBe(12);
    expect(screen.getByRole('button', { name: 'Create Account' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Build CV' })).toBeOnTheScreen();
  });

  it('is a full-width strip (no card radius or side margin), with a bottom edge like the website', async () => {
    await renderWithProviders(
      <BuildProfileBanner guest onCreateAccount={noop} onBuildCv={noop} onDismiss={noop} />,
    );
    const style = flat(screen.getByTestId('home.banner').props.style);
    expect(style.borderRadius ?? 0).toBe(0);
    expect(style.borderBottomWidth).toBeGreaterThan(0);
  });

  it('signed in without a profile: "Fill the form" with an arrow', async () => {
    await renderWithProviders(<BuildProfileBanner guest={false} onFillForm={noop} onDismiss={noop} />);
    expect(screen.getByRole('button', { name: 'Fill the form' })).toBeOnTheScreen();
    expect(screen.getByTestId('home.banner.fillForm.arrow')).toBeOnTheScreen();
  });
});
