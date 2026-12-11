import { StyleSheet } from 'react-native';

import { colors, radius } from '@/theme/tokens';
import { renderWithProviders, screen } from '@/test/render';

import { NotificationRow } from '../NotificationRow';

const flat = (s: unknown) => StyleSheet.flatten(s as never) ?? {};
const item = (id: string, title: string) => ({
  id,
  title,
  message: 'm',
  read: false,
  link: null,
  createdAt: '2026-10-20T10:00:00.000Z',
});

// Round 2 review (s40): the icon sat in a circle while every other tile in the app is a rounded square, and the
// interview icon was blue while interview is indigo everywhere else (D34).
describe('NotificationRow icon tile', () => {
  it('is a rounded square, like the logo tiles', async () => {
    await renderWithProviders(<NotificationRow item={item('a', 'New job posted')} onPress={() => {}} />);
    const tile = flat(screen.getByTestId('notifications.item.a.tile').props.style);
    expect(tile.borderRadius).toBe(radius.sm);
  });

  it.each([
    ['Interview Scheduled', colors.indigoSoft, colors.indigoText],
    ['Documents requested', colors.amberSoft, colors.amberText],
    ['Offer letter received', colors.successSoft, colors.successText],
    ['Application update', colors.brandSoft, colors.brand],
  ])('"%s" uses the status colour of its kind', async (title, bg, fg) => {
    await renderWithProviders(<NotificationRow item={item('a', title)} onPress={() => {}} />);
    expect(flat(screen.getByTestId('notifications.item.a.tile').props.style).backgroundColor).toBe(bg);
    expect(screen.getByTestId('notifications.item.a.icon')).toHaveProp('tintColor', fg);
  });
});
