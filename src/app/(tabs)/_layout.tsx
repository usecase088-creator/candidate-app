import { type AndroidSymbol, type SFSymbol } from 'expo-symbols';
import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { StyleSheet, Text, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/ui/Icon';
import { useSession } from '@/features/auth/sessionStore';
import { TabBarButton } from '@/features/navigation/TabBarButton';
import { useStagedTabs } from '@/features/navigation/useStagedTabs';
import { TopBar } from '@/features/notifications/components/TopBar';
import { PushPrimer } from '@/features/push/PushPrimer';
import { tabBarBottomRoom, tabBarHeight, tabLabelScale, TAB_LABEL_SIZE } from '@/theme/tabBar';
import { colors, fonts } from '@/theme/tokens';

type Tab = {
  name: string;
  title: string;
  /** D32: the title the TopBar shows for this tab (Home shows the wordmark instead). */
  headerTitle?: string;
  testID: string;
  ios: SFSymbol;
  android: AndroidSymbol;
};

// PHASE-1 Task 7: placeholders until the job screens (Phase 2). Icons: SF Symbols on iOS, Material Symbols elsewhere.
const TABS: Tab[] = [
  { name: 'index', title: 'Home', testID: 'tabs.home', ios: 'house', android: 'home' },
  {
    name: 'search',
    title: 'Search',
    headerTitle: 'Search',
    testID: 'tabs.search',
    ios: 'magnifyingglass',
    android: 'search',
  },
  {
    // D36 item 2 (client approved 2026-12-20): "My jobs" (Saved · Applied · Interviews). The route and testID stay
    // `applications`, so links and flows keep working.
    name: 'applications',
    title: 'My jobs',
    headerTitle: 'My jobs',
    testID: 'tabs.applications',
    ios: 'briefcase',
    android: 'work',
  },
  {
    name: 'profile',
    title: 'Profile',
    headerTitle: 'Profile',
    testID: 'tabs.profile',
    ios: 'person.crop.circle',
    android: 'account_circle',
  },
];

/**
 * The four tabs. A visitor who never signed in sees them too (guest browsing, like the website): Home and Search work,
 * and the Applications and Profile tabs ask them to sign in. Someone whose session just ended (Sign out, expired or
 * blocked, deleted) goes to the login screen with the reason (replace: Back can't return); "Browse jobs without signing
 * in" there clears the reason. Restoring shows nothing (the splash is up).
 */
export default function TabsLayout() {
  const status = useSession((s) => s.status);
  const endedReason = useSession((s) => s.signOutReason);
  const { fontScale, width } = useWindowDimensions();
  // One cap for the four labels, so "Applications" fits without shrinking alone (src/theme/tabBar.ts).
  const labelScale = tabLabelScale(width);
  const insets = useSafeAreaInsets();
  const mountedTabs = useStagedTabs(TABS.length - 1, status !== 'restoring');
  if (status === 'restoring') return null; // splash is still up
  if (status === 'signedOut' && endedReason !== undefined) return <Redirect href="/login" />;
  return (
    <>
      <Tabs
        screenOptions={{
          // One slim top bar for the four tabs (D32): wordmark on Home, the tab's title elsewhere, bell on the right.
          header: ({ route }) => <TopBar title={TABS.find((t) => t.name === route.name)?.headerTitle} />,
          // Client 2026-12-21 ("Touch is incomplete"): no borderless ripple (it was a circle cut flat by the bar's
          // top edge); the tab shrinks a little under the finger instead.
          tabBarButton: (props) => <TabBarButton {...props} />,
          tabBarActiveTintColor: colors.brand,
          tabBarInactiveTintColor: colors.mutedForeground,
          // 4 tabs at 320 pt: no side padding, so "Applications" fits (label size: styles.label below).
          // 4 tabs at 320 pt: "Applications" must not be cut off, so 11 pt and no side padding.
          tabBarItemStyle: { paddingHorizontal: 0 },
          // The bar must have room for the labels at large font sizes (src/theme/tabBar.ts).
          tabBarStyle: {
            height: tabBarHeight(Math.min(fontScale, labelScale), insets.bottom),
            paddingBottom: tabBarBottomRoom(insets.bottom),
          },
        }}
      >
        {TABS.map((tab, i) => (
          <Tabs.Screen
            key={tab.name}
            name={tab.name}
            options={{
              title: tab.title,
              // Client 2026-12-21 ("1 sec delay" between tabs): the other screens mount by themselves right after Home
              // is up (one at a time, useStagedTabs), not on the first visit, so a tab switch only shows what is
              // already there (its data is prefetched on sign-in, prefetchOnSignIn).
              lazy: i > mountedTabs,
              // Client 2026-12-21: Home starts at the top of the screen; its hero draws the bell and menu itself.
              headerShown: tab.name !== 'index',
              tabBarButtonTestID: tab.testID,
              tabBarAccessibilityLabel: tab.title,
              // At font scale 2 the labels were cut off by the bar: one line, all four growing by the same capped amount.
              tabBarLabel: ({ color }) => (
                <Text
                  testID={`${tab.testID}.label`}
                  numberOfLines={1}
                  maxFontSizeMultiplier={labelScale}
                  style={[styles.label, { color }]}
                >
                  {tab.title}
                </Text>
              ),
              tabBarIcon: ({ color, size }) => (
                <Icon
                  name={{ ios: tab.ios, android: tab.android, web: tab.android }}
                  tintColor={color}
                  size={size}
                />
              ),
            }}
          />
        ))}
      </Tabs>
      {/* R3 #9: the one-time "Turn on notifications" sheet for a signed-in candidate (never on web). */}
      <PushPrimer />
    </>
  );
}

// 11 pt labels: "Applications" fits under its icon at 320 pt.
const styles = StyleSheet.create({ label: { fontFamily: fonts.medium, fontSize: TAB_LABEL_SIZE } });
