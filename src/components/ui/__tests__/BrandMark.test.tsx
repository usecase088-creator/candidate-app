import { StyleSheet } from 'react-native';
import { renderWithProviders, screen } from '@/test/render';

import { BrandMark, BRAND_LOGO } from '../BrandMark';

const flat = (s: unknown) => StyleSheet.flatten(s as never) ?? {};

// R3 #10: the website's crest (TopNav: logo + "ApronHanger"). One spoken name for the pair, the picture is decoration.
describe('BrandMark', () => {
  it('shows the crest at the given height (3:4 crest, default 28 pt) and the wordmark', async () => {
    await renderWithProviders(<BrandMark testID="brand" />);
    const logo = screen.getByTestId('brand.logo');
    expect(JSON.stringify(logo.props.source)).toContain('brand/logo.png');
    expect(BRAND_LOGO).toBeTruthy();
    expect(flat(logo.props.style)).toMatchObject({ height: 28, width: 21 });
    expect(screen.getByTestId('brand.text')).toHaveTextContent('ApronHanger');
  });

  it('reads as one "ApronHanger" element', async () => {
    await renderWithProviders(<BrandMark testID="brand" />);
    expect(screen.getByTestId('brand')).toHaveProp('accessibilityLabel', 'ApronHanger');
    expect(screen.getByTestId('brand')).toHaveProp('accessible', true);
  });

  it('can show the crest alone, at another size', async () => {
    await renderWithProviders(<BrandMark testID="brand" size={40} wordmark={false} />);
    expect(flat(screen.getByTestId('brand.logo').props.style)).toMatchObject({ height: 40, width: 30 });
    expect(screen.queryByTestId('brand.text')).toBeNull();
  });

  // Seen on the phone 2026-12-25 at 320 dp and the largest text: "ApronHan…" between the menu and the bell.
  it('the name grows at most 1.3x, so it is not cut on a narrow phone with the largest text', async () => {
    await renderWithProviders(<BrandMark testID="brand" />);
    expect(screen.getByTestId('brand.text')).toHaveProp('maxFontSizeMultiplier', 1.3);
    // Beside the guest's Sign in button there is less room still: it shrinks to fit.
    expect(screen.getByTestId('brand.text')).toHaveProp('adjustsFontSizeToFit', true);
  });
});
