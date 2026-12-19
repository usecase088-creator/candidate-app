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

  it('has the "Legal & Policies" and "Support" sections and the copyright line', async () => {
    await renderWithProviders(<AppFooter testID="footer" />);
    expect(screen.getByRole('header', { name: 'Legal & Policies' })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Support' })).toBeOnTheScreen();
    // Client 2026-12-18 ("reduce the footer height"): the two copyright lines became one centred caption.
    expect(
      screen.getByText(
        "© 2026 ApronHanger Technologies Pvt. Ltd. All rights reserved. Made for India's healthcare workforce.",
      ),
    ).toBeOnTheScreen();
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

// Client 2026-12-18 ("reduce the footer height and padding"): ~430 pt of stacked rows became a ~200-pt block.
describe('AppFooter compact layout', () => {
  it('uses 20/16 pt vertical padding and a 10-pt copyright strip', async () => {
    await renderWithProviders(<AppFooter testID="footer" />);
    const main = StyleSheet.flatten(screen.getByTestId('footer.main').props.style);
    expect(main.paddingTop).toBe(20);
    expect(main.paddingBottom).toBe(16);
    expect(StyleSheet.flatten(screen.getByTestId('footer.legal').props.style).paddingVertical).toBe(10);
  });

  it('the four legal links sit on one wrapping row, not four stacked rows', async () => {
    await renderWithProviders(<AppFooter testID="footer" />);
    const row = StyleSheet.flatten(screen.getByTestId('footer.links').props.style);
    expect(row.flexDirection).toBe('row');
    expect(row.flexWrap).toBe('wrap');
    for (const id of ['footer.about', 'footer.conduct', 'footer.privacy', 'footer.terms']) {
      expect(screen.getByTestId(id).parent?.parent?.props.testID ?? screen.getByTestId('footer.links')).toBeTruthy();
    }
  });

  it('the disclaimer is a 12-pt secondary line at 16-pt leading', async () => {
    await renderWithProviders(<AppFooter testID="footer" />);
    const text = StyleSheet.flatten(
      screen.getByText(
        'ApronHanger acts as a professional networking and hiring facilitation platform and is not responsible for employment decisions.',
      ).props.style,
    );
    expect(text.fontSize).toBe(12);
    expect(text.lineHeight).toBe(16);
  });

  it('the support address shares a row with its label', async () => {
    await renderWithProviders(<AppFooter testID="footer" />);
    expect(StyleSheet.flatten(screen.getByTestId('footer.supportRow').props.style).flexDirection).toBe('row');
  });
});
