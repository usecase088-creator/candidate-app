// Website NotificationsMenu as a screen: newest 50, unread marked, tap to read and open. Push (Phase 4) opens the
// same screens through src/lib/linking.ts. D32: flat 72-pt rows, "{n} unread" + "Mark all as read" header, pull to
// refresh, row skeletons while loading.
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';

import { openRoute } from '@/features/navigation/openRoute';
import type { AppNotification } from '@/api/schemas/notifications';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Screen } from '@/components/ui/Screen';
import { ListRowSkeleton } from '@/components/ui/SkeletonPresets';
import { AppText } from '@/components/ui/Text';
import { TextButton } from '@/components/ui/TextButton';
import { queryView } from '@/features/jobs/hooks/queryView';
import { colors, spacing } from '@/theme/tokens';

import { NotificationRow } from '../components/NotificationRow';
import { type DayGroup, groupByDay } from '../logic/groupByDay';
import { useMarkAllRead, useMarkRead, useNotifications } from '../hooks/useNotifications';
import { useNotificationRoute } from '../hooks/useNotificationRoute';

const GROUP_LABEL: Record<DayGroup, string> = { today: 'Today', earlier: 'Earlier' };

const EMPTY_ICON = { ios: 'bell.slash', android: 'notifications_off', web: 'notifications_off' } as const;

export function NotificationsScreen() {
  const router = useRouter();
  const query = useNotifications();
  const markRead = useMarkRead();
  const markAll = useMarkAllRead();
  const routeFor = useNotificationRoute();
  const view = queryView(query);
  const items = query.data?.data ?? [];
  const unread = query.data?.unreadCount ?? 0;
  const rows = groupByDay(items);
  // Pull to refresh shows its own spinner; background refetches never do.
  const [refreshing, setRefreshing] = useState(false);

  // Review of e74ba69 (bug 1): finding the application can wait on the network. One lookup at a time (a second tap
  // pushed it twice), and none lands once the user has left this screen (Back, then a jump anyway).
  const looking = useRef(false);
  const focused = useRef(true);
  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      return () => {
        focused.current = false;
      };
    }, []),
  );

  const open = (n: AppNotification) => {
    if (!n.read) markRead.mutate(n.id);
    if (looking.current) return;
    looking.current = true;
    // D36 item 23: the application it is about, not just the list.
    void routeFor(n)
      .then((route) => {
        if (route && focused.current) openRoute(router, route);
      })
      .finally(() => {
        looking.current = false;
      });
  };

  async function refresh() {
    setRefreshing(true);
    await query.refetch();
    setRefreshing(false);
  }

  return (
    <Screen testID="notifications.screen" padded={false}>
      {view === 'loading' && <ListRowSkeleton testID="notifications.loading" count={6} />}
      {(view === 'error' || view === 'offline') && (
        <ErrorState
          testID="notifications.error"
          message={view === 'offline' ? "You're offline." : 'We could not load your notifications.'}
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
        />
      )}
      {view === 'ready' && items.length === 0 && (
        <EmptyState
          testID="notifications.empty"
          icon={EMPTY_ICON}
          title="No notifications yet"
          message="Updates on applications and saved roles will appear here."
        />
      )}
      {view === 'ready' && items.length > 0 && (
        <FlatList
          testID="notifications.list"
          data={rows}
          keyExtractor={(row) => (row.kind === 'group' ? `group-${row.group}` : row.item.id)}
          renderItem={({ item: row }) =>
            row.kind === 'group' ? (
              <AppText
                testID={`notifications.group.${row.group}`}
                accessibilityRole="header"
                variant="secondary"
                color="mutedForeground"
                style={styles.group}
              >
                {GROUP_LABEL[row.group]}
              </AppText>
            ) : (
              <NotificationRow
                item={row.item}
                onPress={() => open(row.item)}
                onSwipeRead={() => {
                  if (!row.item.read) markRead.mutate(row.item.id);
                }}
              />
            )
          }
          ListHeaderComponent={
            <View testID="notifications.actions" style={styles.actions}>
              <AppText testID="notifications.unread" variant="secondary" color="mutedForeground" tabular>
                {`${unread} unread`}
              </AppText>
              {unread > 0 && (
                <TextButton
                  testID="notifications.readAll"
                  label="Mark all as read"
                  disabled={markAll.isPending}
                  onPress={() => markAll.mutate()}
                />
              )}
            </View>
          }
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void refresh()}
              tintColor={colors.brand}
              colors={[colors.brand]}
              progressBackgroundColor={colors.surface}
            />
          }
          contentContainerStyle={styles.list}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { paddingBottom: spacing['8'] },
  group: { paddingHorizontal: spacing['4'], paddingTop: spacing['3'], paddingBottom: spacing['2'] },
  // Wraps at large text sizes: "Mark all as read" goes under the count instead of off the screen.
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing['2'],
    paddingHorizontal: spacing['4'],
    paddingTop: spacing['2'],
    paddingBottom: spacing['3'],
  },
});
