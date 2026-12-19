import { StyleSheet } from 'react-native';

import { haptic } from '@/lib/haptics';
import { colors, fontSizes, radius } from '@/theme/tokens';
import { fireEvent, renderWithProviders, screen } from '@/test/render';

import { Chip } from '../Chip';

jest.mock('@/lib/haptics', () => ({ haptic: jest.fn() }));

const flat = (s: unknown) => StyleSheet.flatten(s as never) ?? {};
const verticalSlop = (slop: unknown) =>
  typeof slop === 'number' ? slop : ((slop as { top?: number } | undefined)?.top ?? 0);

afterEach(() => jest.clearAllMocks());

// D32: 32-pt tonal pill, 13/500, filled navy when selected (review 2026-12-19), hit area padded to 44, selection haptic.
describe('Chip (D32)', () => {
  it('is a 32-pt full-radius pill with 12-pt side padding and no border when idle', async () => {
    await renderWithProviders(<Chip testID="c" label="Nursing" selected={false} onPress={() => {}} />);
    const style = flat(screen.getByTestId('c').props.style);
    expect(style).toMatchObject({
      minHeight: 32,
      borderRadius: radius.full,
      paddingHorizontal: 12,
      // Was surface2 (invisible on the canvas). R2 issue 2: the tonal `fill`.
      backgroundColor: colors.fill,
    });
    expect(style.borderWidth ?? 0).toBe(0);
  });

  it('labels in the D33 secondary ramp (12/16) at medium weight, foreground when idle', async () => {
    await renderWithProviders(<Chip testID="c" label="Nursing" selected={false} onPress={() => {}} />);
    expect(flat(screen.getByTestId('c.label').props.style)).toMatchObject({
      ...fontSizes.sm,
      fontFamily: 'Inter_500Medium',
      color: colors.foreground,
    });
  });

  // Review 2026-12-19: the outlined tint read as a weak selection; selected is now filled navy with white text (the
  // same as the active Applications tab pill).
  it('selected: filled navy with a light label, and says so', async () => {
    await renderWithProviders(<Chip testID="c" label="Nursing" selected onPress={() => {}} />);
    const chip = screen.getByTestId('c');
    expect(flat(chip.props.style)).toMatchObject({ backgroundColor: colors.primary });
    expect(flat(chip.props.style).borderWidth ?? 0).toBe(0);
    expect(flat(screen.getByTestId('c.label').props.style).color).toBe(colors.primaryForeground);
    expect(chip).toBeSelected();
    expect(screen.getByRole('button', { name: 'Nursing', selected: true })).toBeOnTheScreen();
  });

  it('presses with a selection haptic and a hit area that reaches 48 (Android) / 44 (iOS)', async () => {
    const onPress = jest.fn();
    await renderWithProviders(<Chip testID="c" label="Nursing" selected={false} onPress={onPress} />);
    const chip = screen.getByTestId('c');
    await fireEvent.press(chip);
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(haptic).toHaveBeenCalledWith('selection');
    expect(32 + verticalSlop(chip.props.hitSlop) * 2).toBeGreaterThanOrEqual(48);
  });

  it('can be disabled: no press, no haptic, and it says so', async () => {
    const onPress = jest.fn();
    await renderWithProviders(<Chip testID="c" label="Yes" selected onPress={onPress} disabled />);
    const chip = screen.getByTestId('c');
    await fireEvent.press(chip);
    expect(onPress).not.toHaveBeenCalled();
    expect(haptic).not.toHaveBeenCalled();
    expect(chip).toBeDisabled();
    expect(chip.props.accessibilityState).toMatchObject({ selected: true, disabled: true });
  });

  it('as a radio (one answer of a question) it says radio + checked instead of button + selected', async () => {
    await renderWithProviders(
      <>
        <Chip testID="a" label="Yes" selected role="radio" onPress={() => {}} />
        <Chip testID="b" label="MBBS" selected={false} role="checkbox" onPress={() => {}} />
      </>,
    );
    expect(screen.getByRole('radio', { name: 'Yes', checked: true })).toBeOnTheScreen();
    expect(screen.getByRole('checkbox', { name: 'MBBS', checked: false })).toBeOnTheScreen();
  });

  it('keeps a custom spoken label', async () => {
    await renderWithProviders(
      <Chip testID="c" label="All" selected={false} onPress={() => {}} accessibilityLabel="All categories" />,
    );
    expect(screen.getByRole('button', { name: 'All categories' })).toBeOnTheScreen();
  });

  it('draws an optional 14-pt leading icon in the text colour', async () => {
    await renderWithProviders(
      <Chip
        testID="c"
        label="Remote"
        selected
        onPress={() => {}}
        icon={{ ios: 'location', android: 'location_on', web: 'location_on' }}
      />,
    );
    const icon = screen.getByTestId('c.icon');
    expect(icon).toHaveProp('tintColor', colors.primaryForeground);
    expect(flat(icon.props.style)).toMatchObject({ width: 14, height: 14 });
  });

  it('has no icon or remove button unless asked', async () => {
    await renderWithProviders(<Chip testID="c" label="Remote" selected={false} onPress={() => {}} />);
    expect(screen.queryByTestId('c.icon')).toBeNull();
    expect(screen.queryByTestId('c.remove')).toBeNull();
  });

  it('offers a trailing remove button with its own 44-pt hit area, without firing the chip', async () => {
    const onPress = jest.fn();
    const onRemove = jest.fn();
    await renderWithProviders(
      <Chip testID="c" label="Mumbai" selected onPress={onPress} onRemove={onRemove} />,
    );
    const remove = screen.getByRole('button', { name: 'Remove Mumbai' });
    expect(remove).toBe(screen.getByTestId('c.remove'));
    expect(flat(screen.getByTestId('c.remove.icon').props.style)).toMatchObject({ width: 16, height: 16 });
    expect(16 + verticalSlop(remove.props.hitSlop) * 2).toBeGreaterThanOrEqual(48);
    await fireEvent.press(remove);
    expect(onRemove).toHaveBeenCalledTimes(1);
    expect(onPress).not.toHaveBeenCalled();
  });
});
