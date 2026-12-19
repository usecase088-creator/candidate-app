// D36 item 23: where a tapped notification goes (notification list and push taps). A generic "/applications" link is
// narrowed to the application the notification names, using the cached applications (fetched when not loaded yet).
import { useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { applicationsApi } from '@/features/applications/applicationsApi';
import { APPLICATIONS_KEY } from '@/features/applications/hooks/queryKeys';
import { resolveLink } from '@/lib/linking';

import { notificationRoute, type NotificationText } from '../logic/notificationTarget';

/** A cached list younger than this is used as is. */
const FRESH_MS = 30_000;

export function useNotificationRoute() {
  const client = useQueryClient();
  return useCallback(
    async (n: NotificationText): Promise<string | null> => {
      if (resolveLink(n.link) !== '/applications') return resolveLink(n.link);
      const apps = await client
        .fetchQuery({ queryKey: APPLICATIONS_KEY, queryFn: applicationsApi.list, staleTime: FRESH_MS })
        .catch(() => []);
      return notificationRoute(n, apps);
    },
    [client],
  );
}
