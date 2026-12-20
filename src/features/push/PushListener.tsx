// Mounted once at the root: creates the Android notification channel (R3 #8), registers this phone at sign-in when
// notifications are already allowed, shows notifications that arrive while the app is open (with sound), and opens the
// right screen when the user taps one (also the one that started the app). All routes come from src/lib/linking.ts;
// anything it does not know is ignored.
import { useRouter } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { useEffect } from 'react';

import { openRoute } from '@/features/navigation/openRoute';
import { useSession } from '@/features/auth/sessionStore';
import { useNotificationRoute } from '@/features/notifications/hooks/useNotificationRoute';
import { resolvePushData } from '@/lib/linking';

import { setupPushChannel, syncPushToken } from './pushService';

type Content = { data?: unknown; title?: string | null; body?: string | null };
type Response = { notification?: { request?: { content?: Content } } } | null;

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
  const routeFor = useNotificationRoute();

  // At app start, signed in or not: pushes that arrive before push is switched on in the app still get the channel
  // with sound, and Android 13+ needs a channel before it can show the permission prompt.
  useEffect(() => {
    void setupPushChannel();
  }, []);

  useEffect(() => {
    if (!signedIn) return;
    // Review of e74ba69 (bug 1): two taps while the applications load stacked two screens. Each tap takes a ticket and
    // only the latest one navigates.
    let ticket = 0;
    const open = (response: Response) => {
      const mine = ++ticket;
      const content = response?.notification?.request?.content;
      const route = resolvePushData(content?.data);
      if (route !== '/applications') {
        if (route) openRoute(router, route);
        return;
      }
      // D36 item 23: the backend's generic "/applications" link: open the application the notification names.
      void routeFor({ title: content?.title ?? '', message: content?.body ?? '', link: route }).then((r) => {
        if (r && mine === ticket) openRoute(router, r);
      });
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
  }, [signedIn, router, routeFor]);

  return null;
}
