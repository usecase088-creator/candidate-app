import { StyleSheet } from 'react-native';

import { colors, radius } from '@/theme/tokens';
import { fireEvent, renderWithProviders, screen } from '@/test/render';

import { initialsOf, LogoTile } from '../LogoTile';

const flat = (s: unknown) => StyleSheet.flatten(s as never) ?? {};
const NAME = 'Seed City Multispeciality Hospital';

describe('initialsOf', () => {
  it.each([
    [NAME, 'SC'],
    ['Apollo', 'A'],
    ['', ''],
    ['   ', ''],
    ['seed city', 'SC'],
    ['  Seed   City  ', 'SC'],
    ['Ärzte ohne Grenzen', 'ÄO'],
    ['больница Москва', 'БМ'],
    ['आर्य हॉस्पिटल', 'आह'],
  ])('%j -> %j', (name, want) => {
    expect(initialsOf(name)).toBe(want);
  });
});

describe('LogoTile', () => {
  it('shows the website building icon on brand-soft when there is no logo (client, 2026-12-12)', async () => {
    await renderWithProviders(<LogoTile testID="logo" name={NAME} />);
    const tile = screen.getByTestId('logo');
    expect(screen.getByTestId('logo.icon')).toHaveProp('tintColor', colors.primary);
    expect(screen.queryByText('SC')).toBeNull();
    expect(flat(tile.props.style)).toMatchObject({
      width: 40,
      height: 40,
      borderRadius: radius.sm,
      backgroundColor: colors.brandSoft,
      borderColor: colors.border,
    });
    expect(screen.queryByTestId('logo.image')).toBeNull();
  });

  it('48 and 56 use the md radius and a bigger icon', async () => {
    await renderWithProviders(
      <>
        <LogoTile testID="s" name={NAME} />
        <LogoTile testID="m" name={NAME} size={48} />
        <LogoTile testID="l" name={NAME} size={56} />
      </>,
    );
    expect(flat(screen.getByTestId('m').props.style)).toMatchObject({ width: 48, borderRadius: radius.md });
    expect(flat(screen.getByTestId('l').props.style)).toMatchObject({ width: 56, borderRadius: radius.md });
    expect(screen.getByTestId('m.icon').props.style).toBeDefined();
    expect(flat(screen.getByTestId('l.icon').props.style).width).toBeGreaterThan(
      flat(screen.getByTestId('s.icon').props.style).width as number,
    );
  });

  it('is one image for a screen reader, named after the hospital', async () => {
    await renderWithProviders(<LogoTile testID="logo" name={NAME} />);
    const tile = screen.getByTestId('logo');
    expect(tile).toHaveProp('accessibilityRole', 'image');
    expect(tile).toHaveProp('accessibilityLabel', `${NAME} logo`);
  });

  it('with a uri, draws the cached image over the icon with a hairline ring', async () => {
    await renderWithProviders(<LogoTile testID="logo" name={NAME} uri="https://cdn.example/logo.png" />);
    const image = screen.getByTestId('logo.image');
    expect(image).toHaveProp('source', [{ uri: 'https://cdn.example/logo.png' }]);
    expect(image).toHaveProp('contentFit', 'contain');
    expect(image).toHaveProp('transition', { duration: 150 });
    expect(image).toHaveProp('cachePolicy', 'memory-disk');
    expect(flat(image.props.style)).toMatchObject({ position: 'absolute', backgroundColor: colors.surface });
    expect(flat(screen.getByTestId('logo.ring').props.style)).toMatchObject({
      borderColor: colors.separator,
      borderWidth: StyleSheet.hairlineWidth,
    });
    // The icon stays underneath so something shows until the image arrives.
    expect(screen.getByTestId('logo.icon')).toBeTruthy();
  });

  it('hides the image and keeps the icon when the image fails to load', async () => {
    await renderWithProviders(<LogoTile testID="logo" name={NAME} uri="https://cdn.example/broken.png" />);
    await fireEvent(screen.getByTestId('logo.image'), 'error', { nativeEvent: { error: 'not found' } });
    expect(screen.queryByTestId('logo.image')).toBeNull();
    expect(screen.queryByTestId('logo.ring')).toBeNull();
    expect(screen.getByTestId('logo.icon')).toBeTruthy();
  });

  it('tries again when the uri changes after a failure', async () => {
    const { rerender } = await renderWithProviders(
      <LogoTile testID="logo" name={NAME} uri="https://cdn.example/broken.png" />,
    );
    await fireEvent(screen.getByTestId('logo.image'), 'error', { nativeEvent: { error: 'not found' } });
    expect(screen.queryByTestId('logo.image')).toBeNull();
    await rerender(<LogoTile testID="logo" name={NAME} uri="https://cdn.example/fixed.png" />);
    expect(screen.getByTestId('logo.image')).toHaveProp('source', [{ uri: 'https://cdn.example/fixed.png' }]);
  });

  it('falls back to a generic label for an empty name', async () => {
    await renderWithProviders(<LogoTile testID="logo" name="" />);
    expect(screen.getByTestId('logo')).toHaveProp('accessibilityLabel', 'Hospital logo');
  });
});
