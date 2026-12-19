// Turning push notifications on and off. expo-notifications and expo-device are faked at their edge; the backend is MSW.
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { http, HttpResponse } from 'msw';
import { Alert, Platform } from 'react-native';

import { api } from '@/api/client';
import { secureStorage } from '@/lib/secureStorage';
import { API } from '@/test/msw/handlers';
import { server } from '@/test/msw/server';

import {
  askPushAfterApply,
  disablePush,
  enablePush,
  markPushPrimerShown,
  PUSH_ASKED_KEY,
  PUSH_PRIMER_KEY,
  PUSH_TOKEN_KEY,
  pushPermission,
  setupPushChannel,
  shouldShowPushPrimer,
  syncPushToken,
} from '../pushService';

jest.mock('expo-notifications', () => ({
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  getExpoPushTokenAsync: jest.fn(),
  setNotificationChannelAsync: jest.fn(() => Promise.resolve()),
  AndroidImportance: { DEFAULT: 3, HIGH: 4 },
  AndroidNotificationVisibility: { PUBLIC: 1 },
}));
jest.mock('expo-device', () => ({ isDevice: true }));

const N = jest.mocked(Notifications);
const TOKEN = 'ExponentPushToken[abc123]';

let calls: string[];
let bodies: unknown[];
beforeEach(async () => {
  jest.clearAllMocks();
  (Device as { isDevice: boolean }).isDevice = true;
  await secureStorage.deleteItem(PUSH_TOKEN_KEY);
  await secureStorage.deleteItem(PUSH_ASKED_KEY);
  await secureStorage.deleteItem(PUSH_PRIMER_KEY);
  api.setAuthToken('t');
  calls = [];
  bodies = [];
  server.use(
    http.post(`${API}/api/push-tokens`, async ({ request }) => {
      calls.push('POST');
      bodies.push(await request.json());
      return HttpResponse.json({ success: true });
    }),
    http.delete(`${API}/api/push-tokens`, async ({ request }) => {
      calls.push('DELETE');
      bodies.push(await request.json());
      return HttpResponse.json({ success: true });
    }),
  );
  N.getPermissionsAsync.mockResolvedValue({
    status: 'undetermined',
    granted: false,
    canAskAgain: true,
  } as never);
  N.requestPermissionsAsync.mockResolvedValue({
    status: 'granted',
    granted: true,
    canAskAgain: true,
  } as never);
  N.getExpoPushTokenAsync.mockResolvedValue({ type: 'expo', data: TOKEN });
});

describe('pushPermission', () => {
  it.each([
    ['granted', true, true, 'granted'],
    ['denied', false, false, 'denied'],
    ['undetermined', false, true, 'undetermined'],
  ])('maps %s', async (status, granted, canAskAgain, expected) => {
    N.getPermissionsAsync.mockResolvedValue({ status, granted, canAskAgain } as never);
    await expect(pushPermission()).resolves.toBe(expected);
  });

  it('treats "denied" that can still be asked as not asked yet (Android 13+ before the first question)', async () => {
    // expo-notifications reports "denied" while the app's notifications are off, which on Android 13+ includes a
    // permission that was never requested; canAskAgain tells the two apart (seen on the phone, 2026-10-31).
    N.getPermissionsAsync.mockResolvedValue({ status: 'denied', granted: false, canAskAgain: true } as never);
    await expect(pushPermission()).resolves.toBe('undetermined');
  });

  it('is "unavailable" on an emulator or when the module fails', async () => {
    (Device as { isDevice: boolean }).isDevice = false;
    await expect(pushPermission()).resolves.toBe('unavailable');
    (Device as { isDevice: boolean }).isDevice = true;
    N.getPermissionsAsync.mockRejectedValue(new Error('x'));
    await expect(pushPermission()).resolves.toBe('unavailable');
  });
});

// R3 #8: notifications made no sound. The backend sends channelId 'default' with sound 'default'; the channel must be
// HIGH (heads-up + sound) and exist from app start, before the Android 13+ permission prompt.
describe('setupPushChannel (Android)', () => {
  const CHANNEL = {
    name: 'ApronHanger',
    importance: 4,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: '#326AD9',
    lockscreenVisibility: 1,
    enableVibrate: true,
  };
  afterEach(() => jest.restoreAllMocks());

  it('creates the "default" channel with sound, vibration and heads-up', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    await setupPushChannel();
    expect(N.setNotificationChannelAsync).toHaveBeenCalledWith('default', CHANNEL);
  });

  // Found on the phone (2026-12-12): expo-notifications reads `sound` as a file name in res/raw. 'default' is no such
  // file, so the channel got no sound at all ("Custom sound 'default' not found"). Leaving the key out gives the
  // phone's default notification sound (DEFAULT_NOTIFICATION_URI).
  it('leaves the sound key out so Android uses the default notification sound', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    await setupPushChannel();
    const options = N.setNotificationChannelAsync.mock.calls[0]?.[1];
    expect(options).toBeDefined();
    expect(options).not.toHaveProperty('sound');
  });

  // Client (2026-12-19): an app-own tone, like Uber / inDrive. Android never changes the sound of an existing channel,
  // so the tone gets a new channel, 'alerts'; the backend sends channelId 'alerts' and sound 'notification.wav'.
  // 'default' stays for pushes from a backend that still names it.
  it('creates the "alerts" channel with the app own tone (res/raw notification.wav)', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    await setupPushChannel();
    expect(N.setNotificationChannelAsync).toHaveBeenCalledWith('alerts', {
      ...CHANNEL,
      name: 'ApronHanger alerts',
      sound: 'notification.wav',
    });
  });

  it('does nothing on iOS and never throws', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    await setupPushChannel();
    expect(N.setNotificationChannelAsync).not.toHaveBeenCalled();
    jest.replaceProperty(Platform, 'OS', 'android');
    N.setNotificationChannelAsync.mockRejectedValueOnce(new Error('x'));
    await expect(setupPushChannel()).resolves.toBeUndefined();
  });

  it('enablePush creates the channel before it asks (Android 13+ shows no prompt without one)', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    await enablePush();
    expect(N.setNotificationChannelAsync).toHaveBeenCalledWith('default', CHANNEL);
    expect(N.setNotificationChannelAsync.mock.invocationCallOrder[0]).toBeLessThan(
      N.requestPermissionsAsync.mock.invocationCallOrder[0] ?? 0,
    );
  });
});

describe('enablePush', () => {
  it('asks permission, gets the token, registers it with the platform, and remembers it', async () => {
    await expect(enablePush()).resolves.toEqual({ ok: true });
    expect(N.requestPermissionsAsync).toHaveBeenCalled();
    expect(calls).toEqual(['POST']);
    expect(bodies[0]).toMatchObject({ token: TOKEN, platform: expect.stringMatching(/^(android|ios)$/) });
    expect(await secureStorage.getItem(PUSH_TOKEN_KEY)).toBe(TOKEN);
  });

  it('does not ask again when already allowed', async () => {
    N.getPermissionsAsync.mockResolvedValue({ status: 'granted', granted: true, canAskAgain: true } as never);
    await enablePush();
    expect(N.requestPermissionsAsync).not.toHaveBeenCalled();
  });

  it('stops when the user says no, and registers nothing', async () => {
    N.requestPermissionsAsync.mockResolvedValue({
      status: 'denied',
      granted: false,
      canAskAgain: false,
    } as never);
    await expect(enablePush()).resolves.toEqual({ ok: false, reason: 'denied' });
    expect(calls).toEqual([]);
  });

  it('says "unavailable" on an emulator', async () => {
    (Device as { isDevice: boolean }).isDevice = false;
    await expect(enablePush()).resolves.toEqual({ ok: false, reason: 'unavailable' });
  });

  it('reports a failure (no Firebase file in the build, Expo down, server refuses) without throwing', async () => {
    N.getExpoPushTokenAsync.mockRejectedValue(new Error('Default FirebaseApp is not initialized'));
    await expect(enablePush()).resolves.toEqual({ ok: false, reason: 'failed' });
    N.getExpoPushTokenAsync.mockResolvedValue({ type: 'expo', data: TOKEN });
    server.use(http.post(`${API}/api/push-tokens`, () => HttpResponse.json({ error: 'x' }, { status: 500 })));
    await expect(enablePush()).resolves.toEqual({ ok: false, reason: 'failed' });
    expect(await secureStorage.getItem(PUSH_TOKEN_KEY)).toBeNull();
  });
});

describe('syncPushToken', () => {
  it('registers this phone when notifications are already allowed, without asking', async () => {
    // Android 12 and older grant notifications at install; another account may sign in on the same phone.
    N.getPermissionsAsync.mockResolvedValue({ status: 'granted', granted: true, canAskAgain: true } as never);
    await syncPushToken();
    expect(N.requestPermissionsAsync).not.toHaveBeenCalled();
    expect(calls).toEqual(['POST']);
    expect(await secureStorage.getItem(PUSH_TOKEN_KEY)).toBe(TOKEN);
  });

  it('does nothing, and asks nothing, when notifications are not allowed', async () => {
    await syncPushToken();
    N.getPermissionsAsync.mockResolvedValue({ status: 'denied', granted: false, canAskAgain: false } as never);
    await syncPushToken();
    expect(N.requestPermissionsAsync).not.toHaveBeenCalled();
    expect(calls).toEqual([]);
  });

  it('never throws when the server cannot be reached', async () => {
    N.getPermissionsAsync.mockResolvedValue({ status: 'granted', granted: true, canAskAgain: true } as never);
    server.use(http.post(`${API}/api/push-tokens`, () => HttpResponse.error()));
    await expect(syncPushToken()).resolves.toBeUndefined();
  });
});

describe('disablePush', () => {
  it('removes this phone from the server and forgets the token', async () => {
    await secureStorage.setItem(PUSH_TOKEN_KEY, TOKEN);
    await disablePush();
    expect(calls).toEqual(['DELETE']);
    expect(bodies[0]).toEqual({ token: TOKEN });
    expect(await secureStorage.getItem(PUSH_TOKEN_KEY)).toBeNull();
  });

  it('does nothing when there is no token, and never throws when the server is unreachable', async () => {
    await disablePush();
    expect(calls).toEqual([]);
    await secureStorage.setItem(PUSH_TOKEN_KEY, TOKEN);
    server.use(http.delete(`${API}/api/push-tokens`, () => HttpResponse.error()));
    await expect(disablePush()).resolves.toBeUndefined();
    expect(await secureStorage.getItem(PUSH_TOKEN_KEY)).toBeNull();
  });
});

describe('askPushAfterApply', () => {
  const press = (label: string) =>
    jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => {
      buttons?.find((b) => b.text === label)?.onPress?.();
    });

  it('asks once, after the first application, and turns push on when the user agrees', async () => {
    const alert = press('Turn on');
    await askPushAfterApply();
    expect(alert).toHaveBeenCalledTimes(1);
    expect(calls).toEqual(['POST']);
    alert.mockClear();
    await askPushAfterApply();
    expect(alert).not.toHaveBeenCalled();
  });

  it('remembers "Not now" and does not ask again', async () => {
    const alert = press('Not now');
    await askPushAfterApply();
    expect(calls).toEqual([]);
    alert.mockClear();
    await askPushAfterApply();
    expect(alert).not.toHaveBeenCalled();
    expect(N.requestPermissionsAsync).not.toHaveBeenCalled();
  });

  it('does not ask when the phone already decided or cannot do push', async () => {
    const alert = press('Turn on');
    N.getPermissionsAsync.mockResolvedValue({
      status: 'denied',
      granted: false,
      canAskAgain: false,
    } as never);
    await askPushAfterApply();
    N.getPermissionsAsync.mockResolvedValue({ status: 'granted', granted: true, canAskAgain: true } as never);
    await askPushAfterApply();
    expect(alert).not.toHaveBeenCalled();
  });
});

// R3 #9: a one-time "Turn on notifications" primer after sign-in.
describe('push primer', () => {
  it('shows when the phone can ask and it was never shown, and only once', async () => {
    await expect(shouldShowPushPrimer()).resolves.toBe(true);
    await markPushPrimerShown();
    await expect(shouldShowPushPrimer()).resolves.toBe(false);
  });

  it('does not show when the phone already decided or cannot do push', async () => {
    N.getPermissionsAsync.mockResolvedValue({ status: 'granted', granted: true, canAskAgain: true } as never);
    await expect(shouldShowPushPrimer()).resolves.toBe(false);
    N.getPermissionsAsync.mockResolvedValue({ status: 'denied', granted: false, canAskAgain: false } as never);
    await expect(shouldShowPushPrimer()).resolves.toBe(false);
    (Device as { isDevice: boolean }).isDevice = false;
    N.getPermissionsAsync.mockResolvedValue({ status: 'undetermined', granted: false, canAskAgain: true } as never);
    await expect(shouldShowPushPrimer()).resolves.toBe(false);
  });

  it('leaves the after-apply question as a fallback (its own key)', async () => {
    await markPushPrimerShown();
    expect(await secureStorage.getItem(PUSH_ASKED_KEY)).toBeNull();
  });
});
