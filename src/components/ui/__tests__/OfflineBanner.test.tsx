import { onlineManager } from '@tanstack/react-query';
import { act } from 'react';

import { renderWithProviders, screen } from '@/test/render';

import { OFFLINE_MESSAGE, OfflineBanner } from '../OfflineBanner';

afterEach(() => onlineManager.setOnline(true));

it('shows nothing while online', async () => {
  onlineManager.setOnline(true);
  await renderWithProviders(<OfflineBanner />);
  expect(screen.queryByTestId('offline.banner')).toBeNull();
});

it('appears when the connection drops and goes away when it returns', async () => {
  await renderWithProviders(<OfflineBanner />);
  await act(async () => onlineManager.setOnline(false));
  expect(screen.getByTestId('offline.banner')).toHaveTextContent(OFFLINE_MESSAGE);
  expect(screen.getByRole('alert')).toBeOnTheScreen();
  expect(screen.getByTestId('offline.banner').props.accessibilityLabel).toBe(OFFLINE_MESSAGE);
  await act(async () => onlineManager.setOnline(true));
  expect(screen.queryByTestId('offline.banner')).toBeNull();
});

// Client-eye review 2026-12-25: on Home (no header, D37) the banner sat behind the status bar.
it('pads for the status bar when the screen asks it to (topInset)', async () => {
  const { StyleSheet } = jest.requireActual<typeof import('react-native')>('react-native');
  await act(async () => onlineManager.setOnline(false));
  await renderWithProviders(<OfflineBanner topInset={47} />);
  expect(StyleSheet.flatten(screen.getByTestId('offline.banner').props.style).paddingTop).toBe(47 + 8);
});
