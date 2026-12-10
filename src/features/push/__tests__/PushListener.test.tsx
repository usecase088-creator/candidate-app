// R3 #8: notifications that arrive while the app is open play their sound; the Android channel exists from app start.
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { useSession } from '@/features/auth/sessionStore';
import { renderWithProviders } from '@/test/render';

import { PushListener } from '../PushListener';

jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }));

const N = jest.mocked(Notifications);
// Captured when PushListener.tsx was first imported (before any clearAllMocks).
const handlerCall = N.setNotificationHandler.mock.calls[0];

afterEach(() => jest.restoreAllMocks());

describe('PushListener', () => {
  it('shows a notification that arrives while the app is open with banner, list and sound', async () => {
    const handler = handlerCall?.[0];
    expect(handler).toBeTruthy();
    await expect(handler?.handleNotification({} as never)).resolves.toEqual({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    });
  });

  it('creates the HIGH Android channel at app start, also before sign-in', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    useSession.setState({ status: 'signedOut', signOutReason: undefined } as never);
    N.setNotificationChannelAsync.mockClear();
    await renderWithProviders(<PushListener />);
    expect(N.setNotificationChannelAsync).toHaveBeenCalledWith(
      'default',
      expect.objectContaining({ importance: 4, sound: 'default' }),
    );
  });
});
