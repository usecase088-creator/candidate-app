import { StyleSheet } from 'react-native';

import { useSession } from '@/features/auth/sessionStore';
import { fontSizes, headingLetterSpacing } from '@/theme/tokens';
import { renderWithProviders, screen } from '@/test/render';

import { TopBar } from '../components/TopBar';

const flat = (s: unknown) => StyleSheet.flatten(s as never) ?? {};

// D32: one slim bar per tab. Home shows the wordmark; the other tabs show their title here instead of a second
// 24-pt title inside the screen. Signed out: a Sign in button where the bell would be.
describe('TopBar (D32)', () => {
  it('Home: crest + wordmark, 52 pt, no title header', async () => {
    useSession.setState({ status: 'signedIn' } as never);
    await renderWithProviders(<TopBar />);
    expect(screen.getByTestId('topbar.brand')).toHaveProp('accessibilityLabel', 'ApronHanger');
    expect(screen.getByTestId('topbar.brand.text')).toHaveTextContent('ApronHanger');
    // R3 #10: the website header's logo before the wordmark, 28 pt tall.
    expect(flat(screen.getByTestId('topbar.brand.logo').props.style).height).toBe(28);
    expect(screen.getByTestId('topbar.notifications')).toBeOnTheScreen();
    expect(flat(screen.getByTestId('topbar').props.style).minHeight).toBe(52);
    expect(screen.queryByRole('header')).toBeNull();
    // R3 #13: the wordmark comes from the type ramp (17/22, tight heading tracking), not loose numbers.
    expect(flat(screen.getByTestId('topbar.brand.text').props.style)).toMatchObject({
      fontSize: fontSizes.xl.fontSize,
      lineHeight: fontSizes.xl.lineHeight,
      letterSpacing: headingLetterSpacing(fontSizes.xl.fontSize),
    });
  });

  it('other tabs: the title is the header, the wordmark is gone', async () => {
    useSession.setState({ status: 'signedIn' } as never);
    await renderWithProviders(<TopBar title="My Applications" />);
    expect(screen.getByRole('header', { name: 'My Applications' })).toBeOnTheScreen();
    expect(screen.queryByTestId('topbar.brand')).toBeNull();
    // Client 2026-12-18 ("fix header typography, size and padding"): 20/26 semibold with tight tracking, capped 1.4x.
    expect(screen.getByTestId('topbar.title')).toHaveProp('maxFontSizeMultiplier', 1.4);
    expect(flat(screen.getByTestId('topbar.title').props.style)).toMatchObject({
      fontSize: fontSizes['2xl'].fontSize,
      lineHeight: fontSizes['2xl'].lineHeight,
      letterSpacing: headingLetterSpacing(fontSizes['2xl'].fontSize),
    });
  });

  // Client 2026-12-18: one header system. 52 pt tall, 16 pt on both sides; the bell keeps its 44-pt target.
  it('is 52 pt tall with the 16-pt screen margin on both sides', async () => {
    useSession.setState({ status: 'signedIn' } as never);
    await renderWithProviders(<TopBar title="Search" />);
    const bar = flat(screen.getByTestId('topbar').props.style);
    expect(bar.minHeight).toBe(52);
    expect(bar.paddingLeft).toBe(16);
    expect(bar.paddingRight).toBe(16);
  });

  it('signed out: a Sign in button instead of the bell, capped at 1.3x', async () => {
    useSession.setState({ status: 'signedOut', signOutReason: undefined } as never);
    await renderWithProviders(<TopBar title="Profile" />);
    expect(screen.getByTestId('topbar.signin')).toBeOnTheScreen();
    expect(screen.queryByTestId('topbar.notifications')).toBeNull();
    expect(screen.getByText('Sign in')).toHaveProp('maxFontSizeMultiplier', 1.3);
    // On the title's line, not up against the clock.
    expect(flat(screen.getByTestId('topbar.signin').props.style).alignSelf).toBe('center');
  });
});
