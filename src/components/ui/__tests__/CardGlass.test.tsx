import { StyleSheet } from 'react-native';

import { colors, radius, shadows, glass } from '@/theme/tokens';
import { fireEvent, renderWithProviders, screen } from '@/test/render';

import { Card } from '../Card';
import { GlassView } from '../GlassView';
import { AppText } from '../Text';

const flat = (s: unknown) => StyleSheet.flatten(s as never) ?? {};

// D33: the website's depth. Cards are white, 16 rounded, with a soft shadow and a faint edge; glass is see-through
// white over photos and gradients (website bg-white/80 + backdrop-blur).
describe('Card', () => {
  it('is a white rounded card with the website shadow', async () => {
    await renderWithProviders(
      <Card testID="c">
        <AppText>Body</AppText>
      </Card>,
    );
    expect(flat(screen.getByTestId('c').props.style)).toMatchObject({
      backgroundColor: colors.surface,
      borderRadius: radius.card,
      boxShadow: shadows.card,
    });
    expect(radius.card).toBe(16);
  });

  it('becomes one button with press feedback when it has onPress', async () => {
    const onPress = jest.fn();
    await renderWithProviders(
      <Card testID="c" onPress={onPress} accessibilityLabel="Open Staff Nurse">
        <AppText>Staff Nurse</AppText>
      </Card>,
    );
    fireEvent.press(screen.getByRole('button', { name: 'Open Staff Nurse' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

describe('GlassView', () => {
  it('is see-through white with a light edge and shadow', async () => {
    await renderWithProviders(
      <GlassView testID="g">
        <AppText>Verified hospitals</AppText>
      </GlassView>,
    );
    const style = flat(screen.getByTestId('g').props.style);
    expect(style).toMatchObject({ borderColor: glass.border, boxShadow: shadows.soft });
    expect(glass.fill).toMatch(/^rgba\(255,255,255,0\.\d+\)$/);
    expect(screen.getByText('Verified hospitals')).toBeOnTheScreen();
  });
});
