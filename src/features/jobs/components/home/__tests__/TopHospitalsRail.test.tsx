// Client-eye review 2026-12-25: a hospital logo that fails to load left an empty box. The rail uses LogoTile, which
// shows the building icon until the logo loads and again if it fails.
import { StyleSheet } from 'react-native';

import { renderWithProviders, fireEvent, screen } from '@/test/render';

import type { TopHospital } from '../../../logic/homeRails';
import { TopHospitalsRail } from '../TopHospitalsRail';

const seed: TopHospital = { id: 'h-seed', name: 'Seed City Hospital', logoUrl: 'https://x/seed.png', verified: true, openJobs: 2 };
const valley: TopHospital = { id: 'h-valley', name: 'Valley Care', logoUrl: null, verified: false, openJobs: 1 };

describe('TopHospitalsRail', () => {
  it('each card shows the hospital logo tile with the icon fallback; a failed logo falls back to the icon', async () => {
    await renderWithProviders(<TopHospitalsRail hospitals={[seed, valley]} onOpen={jest.fn()} />);
    expect(screen.getByTestId('home.topHospitals.item.h-seed.logo.image')).toBeOnTheScreen();
    expect(screen.getByTestId('home.topHospitals.item.h-valley.logo.icon')).toBeOnTheScreen();
    expect(screen.queryByTestId('home.topHospitals.item.h-valley.logo.image')).toBeNull();
    await fireEvent(screen.getByTestId('home.topHospitals.item.h-seed.logo.image'), 'error', {
      nativeEvent: { error: 'not found' },
    });
    expect(screen.queryByTestId('home.topHospitals.item.h-seed.logo.image')).toBeNull();
    expect(screen.getByTestId('home.topHospitals.item.h-seed.logo.icon')).toBeOnTheScreen();
  });

  it('the wording and the tap stay: "n open roles", verified mark, a tap searches the hospital', async () => {
    const onOpen = jest.fn();
    await renderWithProviders(<TopHospitalsRail hospitals={[seed, valley]} onOpen={onOpen} />);
    expect(screen.getByText('Top hospitals')).toBeOnTheScreen();
    expect(screen.getByText('2 open roles')).toBeOnTheScreen();
    expect(screen.getByText('1 open role')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('home.topHospitals.item.h-seed'));
    expect(onOpen).toHaveBeenCalledWith('Seed City Hospital');
  });

  it('leaves room under the cards, so the scroll view does not cut off their shadow', async () => {
    await renderWithProviders(<TopHospitalsRail hospitals={[seed, valley]} onOpen={jest.fn()} />);
    const rail = screen.getByTestId('home.topHospitals.rail');
    expect(StyleSheet.flatten(rail.props.contentContainerStyle).paddingBottom).toBeGreaterThanOrEqual(10);
  });

  it('nothing to show: nothing rendered', async () => {
    await renderWithProviders(<TopHospitalsRail hospitals={[]} onOpen={jest.fn()} />);
    expect(screen.queryByTestId('home.topHospitals')).toBeNull();
  });
});
