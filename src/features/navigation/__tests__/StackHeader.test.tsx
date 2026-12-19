// Review 2026-12-19: the native stack header was ~8 dp taller than the tabs' TopBar and put the title ~37 dp after the
// back arrow. Pushed screens now draw our own bar: the same 52-pt row as the tabs, the title ~14 dp after the chevron.
import { StyleSheet, Text } from 'react-native';

import { fireEvent, renderWithProviders, screen } from '@/test/render';
import { TOP_BAR_HEIGHT } from '@/features/notifications/components/TopBar';
import { colors } from '@/theme/tokens';

import { StackHeader, type StackHeaderProps } from '../StackHeader';

const flat = (s: unknown) => StyleSheet.flatten(s as never) ?? {};

const make = (over: Record<string, unknown> = {}) => {
  const navigation = { goBack: jest.fn(), canGoBack: jest.fn(() => true) };
  const props = {
    back: { title: 'Home', href: undefined },
    options: { title: 'Saved jobs' },
    route: { key: 'k', name: 'saved-jobs' },
    navigation,
    ...over,
  };
  return { props: props as unknown as StackHeaderProps, navigation };
};

describe('StackHeader', () => {
  it('is the same height as the tab TopBar, with the title as a header for screen readers', async () => {
    const { props } = make();
    await renderWithProviders(<StackHeader {...props} />);
    const bar = screen.getByTestId('stack.header');
    expect(flat(bar.props.style)).toMatchObject({
      minHeight: TOP_BAR_HEIGHT,
      backgroundColor: colors.surface,
    });
    expect(screen.getByRole('header', { name: 'Saved jobs' })).toBeOnTheScreen();
  });

  it('the back chevron goes back and sits close to the title (about 14 dp, not 37)', async () => {
    const { props, navigation } = make();
    await renderWithProviders(<StackHeader {...props} />);
    const back = screen.getByTestId('stack.header.back');
    // "Go back", so it is never confused with the old in-content "Back" buttons the screen tests rule out.
    expect(back.props.accessibilityLabel).toBe('Go back');
    await fireEvent.press(back);
    expect(navigation.goBack).toHaveBeenCalled();
    expect(flat(screen.getByTestId('stack.header.title').props.style).marginLeft).toBeLessThanOrEqual(8);
  });

  it('no back chevron on the first screen of the stack', async () => {
    const { props } = make({ back: undefined });
    await renderWithProviders(<StackHeader {...props} />);
    expect(screen.queryByTestId('stack.header.back')).toBeNull();
  });

  it('draws the screen headerRight', async () => {
    const { props } = make({
      options: { title: 'Offer', headerRight: () => <Text testID="right">Share</Text> },
    });
    await renderWithProviders(<StackHeader {...props} />);
    expect(screen.getByTestId('right')).toBeOnTheScreen();
  });
});
