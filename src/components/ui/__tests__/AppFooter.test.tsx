// Client #5 (UI-ROUND3.md): the website footer (candidates/src/components/layout/Footer.tsx) at the end of Home and
// Profile. Website wording; the legal links open the same pages as Settings; Support opens the mail app.
import * as WebBrowser from 'expo-web-browser';
import { Linking, StyleSheet } from 'react-native';

import { ABOUT_URL, CODE_OF_CONDUCT_URL, PRIVACY_URL, TERMS_URL } from '@/lib/site';
import { fireEvent, renderWithProviders, screen } from '@/test/render';

import { AppFooter, SUPPORT_EMAIL } from '../AppFooter';

jest.mock('expo-web-browser', () => ({
  openBrowserAsync: jest.fn(() => Promise.resolve({ type: 'cancel' })),
}));

afterEach(() => jest.clearAllMocks());

describe('AppFooter', () => {
  it('shows the logo, the name and the website disclaimer, word for word', async () => {
    await renderWithProviders(<AppFooter testID="footer" />);
    expect(screen.getByTestId('footer.logo')).toBeOnTheScreen();
    expect(screen.getByText('ApronHanger')).toBeOnTheScreen();
    expect(
      screen.getByText(
        'ApronHanger acts as a professional networking and hiring facilitation platform and is not responsible for employment decisions.',
      ),
    ).toBeOnTheScreen();
  });

  it('has the "Legal & Policies" and "Support" sections and the copyright lines', async () => {
    await renderWithProviders(<AppFooter testID="footer" />);
    expect(screen.getByRole('header', { name: 'Legal & Policies' })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Support' })).toBeOnTheScreen();
    expect(
      screen.getByText('© 2026 ApronHanger Technologies Pvt. Ltd. All rights reserved.'),
    ).toBeOnTheScreen();
    expect(screen.getByText("Made for India's healthcare workforce.")).toBeOnTheScreen();
  });

  it.each([
    ['About', ABOUT_URL],
    ['Code of Conduct', CODE_OF_CONDUCT_URL],
    ['Privacy Policy', PRIVACY_URL],
    ['Terms & Conditions', TERMS_URL],
  ])('"%s" opens %s in the in-app browser (same as Settings)', async (label, url) => {
    await renderWithProviders(<AppFooter testID="footer" />);
    await fireEvent.press(screen.getByRole('link', { name: label }));
    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith(url);
  });

  it('the support address is the website one and opens the mail app', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await renderWithProviders(<AppFooter testID="footer" />);
    expect(SUPPORT_EMAIL).toBe('support@apronhanger.work');
    await fireEvent.press(screen.getByRole('link', { name: 'support@apronhanger.work' }));
    expect(open).toHaveBeenCalledWith('mailto:support@apronhanger.work');
  });

  it('every link is at least 44 pt tall to touch', async () => {
    await renderWithProviders(<AppFooter testID="footer" />);
    for (const id of ['footer.about', 'footer.conduct', 'footer.privacy', 'footer.terms', 'footer.support']) {
      const node = screen.getByTestId(id);
      const slop = (node.props.hitSlop?.top ?? 0) + (node.props.hitSlop?.bottom ?? 0);
      const minHeight = Number(StyleSheet.flatten(node.props.style)?.minHeight ?? 0);
      expect(minHeight + slop).toBeGreaterThanOrEqual(44);
    }
  });
});

// Client review 2026-12-12 (s06): the footer text started 24 pt in while the cards start 16 pt in.
describe('AppFooter alignment', () => {
  it('uses the 16-pt screen margin, like the job cards', async () => {
    await renderWithProviders(<AppFooter testID="footer" />);
    expect(StyleSheet.flatten(screen.getByTestId('footer.main').props.style).paddingHorizontal).toBe(16);
    expect(StyleSheet.flatten(screen.getByTestId('footer.legal').props.style).paddingHorizontal).toBe(16);
  });

  // Round 3 review (s05, s06): 32 pt above the footer plus the last card's 12-pt gap left a ~44-pt empty band.
  it('sits 12 pt below the content, so after the last card the gap is the usual 24 pt', async () => {
    await renderWithProviders(<AppFooter testID="footer" />);
    expect(StyleSheet.flatten(screen.getByTestId('footer').props.style).marginTop).toBe(12);
  });
});
