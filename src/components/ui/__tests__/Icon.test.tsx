// Icons at large font sizes, and drawn in the first frame.
// Android: the Material Symbol is text in a box of `size`; that text grows with the phone's font size, so at font scale
// 2 it was clipped (seen on the phone, 2026-11-01): the glyph gets size / fontScale, the box stays `size`. Client
// 2026-12-21: the glyph is drawn synchronously (no SymbolView, which paints an empty box for a frame while it awaits
// its font). iPhone draws a real symbol.
import * as RN from 'react-native';

import { MATERIAL_SYMBOLS_FONT } from '@/theme/fonts';
import { materialGlyph } from '@/theme/materialGlyphs';
import { render, screen } from '@/test/render';

import { Icon as AndroidIcon } from '../Icon.android';
import { Icon as IosIcon } from '../Icon.ios';

jest.mock('expo-symbols', () => {
  const { View } = jest.requireActual('react-native');
  return {
    SymbolView: (props: { size?: number; style?: unknown; testID?: string }) => (
      <View testID={props.testID} style={props.style} accessibilityHint={`symbolview size ${props.size}`} />
    ),
  };
});

const NAME = { ios: 'bell', android: 'notifications', web: 'notifications' } as const;

let currentFontScale = 1;
function useFontScale(fontScale: number) {
  currentFontScale = fontScale;
}

beforeEach(() => {
  currentFontScale = 1;
  // React Native's Jest setup reports fontScale 2 by default; useWindowDimensions reads Dimensions.get('window').
  jest
    .spyOn(RN.Dimensions, 'get')
    .mockImplementation(() => ({ width: 320, height: 640, scale: 3, fontScale: currentFontScale }));
});

afterEach(() => jest.restoreAllMocks());

/** The glyph text is aria-hidden (decorative), so the query must include hidden elements. */
const glyphOf = (icon: ReturnType<typeof screen.getByTestId>) =>
  screen.getByTestId(`${String(icon.props.testID)}.glyph`, { includeHiddenElements: true });

describe('Icon (Android)', () => {
  it('draws the Material Symbol glyph itself, in the preloaded font, with the tint', async () => {
    await render(<AndroidIcon testID="icon" name={NAME} size={24} tintColor="#123456" />);
    const icon = screen.getByTestId('icon');
    // No SymbolView: nothing waits for a font.
    expect(icon.props.accessibilityHint).toBeUndefined();
    const text = glyphOf(icon);
    expect(text.props.children).toBe(materialGlyph('notifications'));
    expect(text).toHaveStyle({ fontFamily: MATERIAL_SYMBOLS_FONT, color: '#123456', fontSize: 24, lineHeight: 24 });
    expect(text).toHaveProp('aria-hidden', true);
  });

  it('keeps the drawn icon at its size when the phone font is made larger', async () => {
    useFontScale(2);
    await render(<AndroidIcon testID="icon" name={NAME} size={24} tintColor="#000" />);
    const icon = screen.getByTestId('icon');
    // The glyph's font size is divided by the font scale; Android multiplies it back to 24.
    expect(glyphOf(icon)).toHaveStyle({ fontSize: 12, lineHeight: 12 });
    // The box stays 24 x 24, so nothing around it moves.
    expect(icon).toHaveStyle({ width: 24, height: 24 });
  });

  it('changes nothing at the normal font size', async () => {
    useFontScale(1);
    await render(<AndroidIcon testID="icon" name={NAME} size={20} tintColor="#000" />);
    expect(glyphOf(screen.getByTestId('icon'))).toHaveStyle({ fontSize: 20 });
    expect(screen.getByTestId('icon')).toHaveStyle({ width: 20, height: 20 });
  });

  it('a name the table does not list falls back to SymbolView, same size rule', async () => {
    useFontScale(2);
    await render(
      <AndroidIcon testID="icon" name={{ ios: 'bell', android: 'no_such_icon' as never }} size={24} tintColor="#000" />,
    );
    expect(screen.getByTestId('icon').props.accessibilityHint).toBe('symbolview size 12');
    expect(screen.getByTestId('icon')).toHaveStyle({ width: 24, height: 24 });
  });
});

describe('Icon (iPhone)', () => {
  it('passes the size through: a real symbol does not grow with the font', async () => {
    useFontScale(2);
    await render(<IosIcon testID="icon" name={NAME} size={24} tintColor="#000" />);
    expect(screen.getByTestId('icon').props.accessibilityHint).toBe('symbolview size 24');
  });
});
