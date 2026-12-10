// R3 #9 (client: "it does not ask the user for permission of notifications"): a one-time primer after sign-in that
// leads to the system prompt. expo-notifications is the shared Jest stand-in; the backend is MSW.
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { http, HttpResponse } from 'msw';

import { api } from '@/api/client';
import { useSession } from '@/features/auth/sessionStore';
import { secureStorage } from '@/lib/secureStorage';
import { API } from '@/test/msw/handlers';
import { server } from '@/test/msw/server';
import { act, fireEvent, renderWithProviders, screen, waitFor } from '@/test/render';

import { PushPrimer } from '../PushPrimer';
import { PUSH_PRIMER_KEY } from '../pushService';

jest.mock('expo-device', () => ({ isDevice: true }));

const N = jest.mocked(Notifications);
let posts: number;

beforeEach(async () => {
  jest.clearAllMocks();
  (Device as { isDevice: boolean }).isDevice = true;
  await secureStorage.deleteItem(PUSH_PRIMER_KEY);
  api.setAuthToken('t');
  useSession.setState({ status: 'signedIn' } as never);
  N.getPermissionsAsync.mockResolvedValue({ status: 'undetermined', granted: false, canAskAgain: true } as never);
  posts = 0;
  server.use(
    http.post(`${API}/api/push-tokens`, () => {
      posts += 1;
      return HttpResponse.json({ success: true });
    }),
  );
});

describe('PushPrimer', () => {
  // First render of the file loads the UI kit: slow on a busy laptop.
  jest.setTimeout(20_000);
  it('asks a signed-in candidate once, in plain words, with Turn on and Not now', async () => {
    await renderWithProviders(<PushPrimer delayMs={0} />);
    expect(await screen.findByTestId('push.primer')).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Turn on notifications' })).toBeOnTheScreen();
    expect(
      screen.getByText(
        'Get alerts when hospitals review your application, schedule interviews or send offers.',
      ),
    ).toBeOnTheScreen();
    expect(screen.getByTestId('push.primer.enable')).toHaveProp('accessibilityLabel', 'Turn on');
    expect(screen.getByTestId('push.primer.later')).toHaveProp('accessibilityLabel', 'Not now');
    // Remembered as soon as it shows: never a second time, even if the app is closed while it is up.
    expect(await secureStorage.getItem(PUSH_PRIMER_KEY)).toBe('1');
  });

  it('Turn on: closes and opens the system prompt, then registers the phone', async () => {
    await renderWithProviders(<PushPrimer delayMs={0} />);
    fireEvent.press(await screen.findByTestId('push.primer.enable'));
    await waitFor(() => expect(screen.queryByTestId('push.primer')).toBeNull());
    await waitFor(() => expect(N.requestPermissionsAsync).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(posts).toBe(1));
  });

  it('Not now: closes, asks nothing, and does not come back', async () => {
    const first = await renderWithProviders(<PushPrimer delayMs={0} />);
    fireEvent.press(await screen.findByTestId('push.primer.later'));
    await waitFor(() => expect(screen.queryByTestId('push.primer')).toBeNull());
    expect(N.requestPermissionsAsync).not.toHaveBeenCalled();
    await first.unmount();
    await renderWithProviders(<PushPrimer delayMs={0} />);
    await act(async () => undefined);
    expect(screen.queryByTestId('push.primer')).toBeNull();
  });

  it('shows nothing to a visitor, or when the phone already decided or cannot do push', async () => {
    useSession.setState({ status: 'signedOut', signOutReason: undefined } as never);
    const guest = await renderWithProviders(<PushPrimer delayMs={0} />);
    await act(async () => undefined);
    expect(screen.queryByTestId('push.primer')).toBeNull();
    await guest.unmount();

    useSession.setState({ status: 'signedIn' } as never);
    N.getPermissionsAsync.mockResolvedValue({ status: 'granted', granted: true, canAskAgain: true } as never);
    const granted = await renderWithProviders(<PushPrimer delayMs={0} />);
    await act(async () => undefined);
    expect(screen.queryByTestId('push.primer')).toBeNull();
    await granted.unmount();

    (Device as { isDevice: boolean }).isDevice = false;
    N.getPermissionsAsync.mockResolvedValue({ status: 'undetermined', granted: false, canAskAgain: true } as never);
    await renderWithProviders(<PushPrimer delayMs={0} />);
    await act(async () => undefined);
    expect(screen.queryByTestId('push.primer')).toBeNull();
    expect(await secureStorage.getItem(PUSH_PRIMER_KEY)).toBeNull();
  });

  it('closes on Android Back without asking', async () => {
    await renderWithProviders(<PushPrimer delayMs={0} />);
    const sheet = await screen.findByTestId('push.primer.modal');
    await act(async () => sheet.props.onRequestClose());
    await waitFor(() => expect(screen.queryByTestId('push.primer')).toBeNull());
    expect(N.requestPermissionsAsync).not.toHaveBeenCalled();
  });
});
