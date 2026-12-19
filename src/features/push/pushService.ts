// Push notifications: ask permission, register this phone's Expo push token with the backend, forget it again.
// Permission is asked at a useful moment, never on first launch: a one-time primer after sign-in (R3 #9, PushPrimer), the
// question after the first application as a fallback, or from Settings.
// Every failure ends as a plain result: the app works the same without push.
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance, AndroidNotificationVisibility } from 'expo-notifications';
import { Alert, Platform } from 'react-native';
import { z } from 'zod';

import { api } from '@/api/client';
import { secureStorage } from '@/lib/secureStorage';
import { colors } from '@/theme/tokens';

export const PUSH_TOKEN_KEY = 'push.token';
/** Set once the "turn on notifications?" question has been shown, so it is asked only once. */
export const PUSH_ASKED_KEY = 'push.asked';
/** Set once the after-sign-in primer (R3 #9) has been shown on this phone, whatever the answer. */
export const PUSH_PRIMER_KEY = 'push.primer';

const Ok = z.object({ success: z.boolean() }).loose();

export type PushPermission = 'granted' | 'denied' | 'undetermined' | 'unavailable';
export type EnablePushResult = { ok: true } | { ok: false; reason: 'denied' | 'unavailable' | 'failed' };

export async function pushPermission(): Promise<PushPermission> {
  if (!Device.isDevice) return 'unavailable';
  try {
    const p = await Notifications.getPermissionsAsync();
    if (p.granted || p.status === 'granted') return 'granted';
    // Android 13+ reports "denied" for a permission that was never requested (notifications are simply off);
    // only a refusal the app may not ask about again is a real "denied".
    return p.status === 'denied' && !p.canAskAgain ? 'denied' : 'undetermined';
  } catch {
    return 'unavailable';
  }
}

/** Channel for pushes from a backend that still names channelId 'default': the phone's default sound. */
const DEFAULT_CHANNEL_ID = 'default';
/**
 * D35: the app's own tone (assets/sounds/notification.wav, bundled by the expo-notifications plugin into res/raw).
 * Android never changes the sound of a channel that exists, so the tone has its own channel; the backend sends
 * channelId 'alerts' and sound 'notification.wav' (iOS plays the bundled file by that name). To change the tone, replace
 * the file under the same name: the channel points at the file, so no backend change is needed.
 */
const ALERTS_CHANNEL_ID = 'alerts';
const ALERT_SOUND = 'notification.wav';

/**
 * R3 #8: Android plays a sound and shows a heads-up banner only on a HIGH channel with a sound. Created at app start
 * (PushListener), so pushes that arrive before push is switched on in the app have them too, and again before the
 * permission prompt: Android 13+ shows no prompt while the app has no channel. Android never changes the importance or
 * sound of a channel that already exists. iOS has no channels. Never throws.
 */
export async function setupPushChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  const common = {
    importance: AndroidImportance.HIGH,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: colors.brand,
    lockscreenVisibility: AndroidNotificationVisibility.PUBLIC,
    enableVibrate: true,
  };
  try {
    // No `sound` key: expo-notifications reads it as a res/raw file name ('default' is none, so the channel was
    // silent). Without it the channel plays the phone's default notification sound.
    await Notifications.setNotificationChannelAsync(DEFAULT_CHANNEL_ID, { name: 'ApronHanger', ...common });
    await Notifications.setNotificationChannelAsync(ALERTS_CHANNEL_ID, {
      name: 'ApronHanger alerts',
      ...common,
      sound: ALERT_SOUND,
    });
  } catch {
    // Without the channel Android uses its fallback one: the app still works.
  }
}

export async function enablePush(): Promise<EnablePushResult> {
  if (!Device.isDevice) return { ok: false, reason: 'unavailable' };
  try {
    await setupPushChannel();
    let permission = await pushPermission();
    if (permission === 'undetermined' || permission === 'denied') {
      const asked = await Notifications.requestPermissionsAsync();
      permission = asked.granted || asked.status === 'granted' ? 'granted' : 'denied';
    }
    if (permission !== 'granted') return { ok: false, reason: 'denied' };
    const projectId = (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas
      ?.projectId;
    const { data: token } = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined);
    await api.post('/api/push-tokens', { token, platform: Platform.OS === 'ios' ? 'ios' : 'android' }, Ok);
    await secureStorage.setItem(PUSH_TOKEN_KEY, token);
    return { ok: true };
  } catch {
    return { ok: false, reason: 'failed' };
  }
}

/**
 * At sign-in: when notifications are already allowed (Android 12 and older allow them at install, or an earlier
 * account on this phone said yes), register this phone for the signed-in person. Never asks, never throws.
 */
export async function syncPushToken(): Promise<void> {
  if ((await pushPermission()) !== 'granted') return;
  await enablePush();
}

/** Sign-out / account deletion: this phone stops getting this person's notifications. Best effort. */
export async function disablePush(): Promise<void> {
  try {
    const token = await secureStorage.getItem(PUSH_TOKEN_KEY);
    if (!token) return;
    try {
      await api.deleteJson('/api/push-tokens', { token }, Ok);
    } finally {
      await secureStorage.deleteItem(PUSH_TOKEN_KEY);
    }
  } catch {
    // Offline or expired: the backend forgets a dead token by itself.
  }
}

/** After the first application: ask once whether to switch notifications on. */
export async function askPushAfterApply(): Promise<void> {
  try {
    if ((await secureStorage.getItem(PUSH_ASKED_KEY)) === '1') return;
    if ((await pushPermission()) !== 'undetermined') return;
    await secureStorage.setItem(PUSH_ASKED_KEY, '1');
    const yes = await new Promise<boolean>((resolve) => {
      Alert.alert(
        'Get updates on your application?',
        'Turn on notifications to hear when a recruiter responds, schedules an interview or sends an offer.',
        [
          { text: 'Not now', style: 'cancel', onPress: () => resolve(false) },
          { text: 'Turn on', onPress: () => resolve(true) },
        ],
        { cancelable: true, onDismiss: () => resolve(false) },
      );
    });
    if (yes) await enablePush();
  } catch {
    // The question is a nicety: never get in the way of the application that just succeeded.
  }
}

/**
 * R3 #9: show the "Turn on notifications" primer? Only once per phone, and only while the phone can still ask (not on an
 * emulator, not after the person already allowed or refused). Never throws.
 */
export async function shouldShowPushPrimer(): Promise<boolean> {
  try {
    if ((await secureStorage.getItem(PUSH_PRIMER_KEY)) === '1') return false;
    return (await pushPermission()) === 'undetermined';
  } catch {
    return false;
  }
}

/** The primer was shown: never again on this phone (the after-apply question keeps its own key, as a fallback). */
export async function markPushPrimerShown(): Promise<void> {
  try {
    await secureStorage.setItem(PUSH_PRIMER_KEY, '1');
  } catch {
    // Worst case it shows once more.
  }
}
