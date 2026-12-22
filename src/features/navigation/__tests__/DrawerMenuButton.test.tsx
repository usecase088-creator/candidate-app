import { fireEvent, renderWithProviders, screen } from '@/test/render';

import { useDrawerStore } from '../drawerStore';
import { StackHeader, type StackHeaderProps } from '../StackHeader';

const make = (back: unknown) =>
  ({
    back,
    options: { title: 'Saved jobs' },
    route: { key: 'k', name: 'saved-jobs' },
    navigation: { goBack: jest.fn(), canGoBack: jest.fn(() => true) },
  }) as unknown as StackHeaderProps;

beforeEach(() => useDrawerStore.setState({ open: false }));

describe('StackHeader hamburger', () => {
  it('on the first screen of a stack (no back chevron) the menu button opens the drawer', async () => {
    await renderWithProviders(<StackHeader {...make(undefined)} />);
    const menu = screen.getByTestId('drawer.open');
    expect(menu.props.accessibilityLabel).toBe('Menu');
    await fireEvent.press(menu);
    expect(useDrawerStore.getState().open).toBe(true);
  });

  it('with a back chevron there is no hamburger', async () => {
    await renderWithProviders(<StackHeader {...make({ title: 'Home', href: undefined })} />);
    expect(screen.queryByTestId('drawer.open')).toBeNull();
    expect(screen.getByTestId('stack.header.back')).toBeOnTheScreen();
  });
});
