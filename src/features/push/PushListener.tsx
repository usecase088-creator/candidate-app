// Mounted once at the root: creates the Android notification channel (R3 #8), registers this phone at sign-in when
// notifications are already allowed, shows notifications that arrive while the app is open (with sound), and opens the
// right screen when the user taps one (also the one that started the app). All routes come from src/lib/linking.ts;
// anything it does not know is ignored.
import { useRouter } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { useEffect } from 'react';

import { useSession } from '@/features/auth/sessionStore';
import { resolvePushData } from '@/lib/linking';

import { setupPushChannel, syncPushToken } from './pushService';

type Response = { notification?: { request?: { content?: { data?: unknown } } } } | null;

// R3 #8: a notification that arrives while the app is open shows and plays its sound (it was silent before).
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/** The notification that started the app is looked at once per launch, not again after a later sign-in. */
let startupChecked = false;

/** Jest only. */
export function resetPushListenerForTests() {
  startupChecked = false;
}

export function PushListener() {
  const router = useRouter();
  const signedIn = useSession((s) => s.status === 'signedIn');

  // At app start, signed in or not: pushes that arrive before push is switched on in the app still get the channel
  // with sound, and Android 13+ needs a channel before it can show the permission prompt.
  useEffect(() => {
    void setupPushChannel();
  }, []);

  useEffect(() => {
    if (!signedIn) return;
    const open = (response: Response) => {
      const route = resolvePushData(response?.notification?.request?.content?.data);
      if (route) router.push(route as never);
    };
    void syncPushToken();
    const subscription = Notifications.addNotificationResponseReceivedListener(open);
    if (!startupChecked) {
      startupChecked = true;
      void Notifications.getLastNotificationResponseAsync()
        .then(open)
        .catch(() => undefined);
    }
    return () => subscription.remove();
  }, [signedIn, router]);

  return null;
}
