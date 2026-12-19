import { QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { api } from '@/api/client';
import { ToastProvider } from '@/components/ui/Toast';
import { PushListener } from '@/features/push/PushListener';
import { UpdateGate } from '@/features/appConfig/UpdateGate';
import { AUTH_SCREEN_OPTIONS } from '@/features/auth/authPresentation';
import { useSession } from '@/features/auth/sessionStore';
import { useFilterStore } from '@/features/jobs/filterStore';
import { applyFirstRunPrefs, loadFirstRun } from '@/features/onboarding/firstRun';
import { getEnv } from '@/lib/env';
import { appQueryClient, setupFocusManager, setupOnlineManager } from '@/lib/queryClient';
import { secureStorage } from '@/lib/secureStorage';
import { initSentry, reportApiError, sendInstallCheckEvent } from '@/lib/sentry';
import { filterSheetOptions } from '@/features/navigation/filterSheetOptions';
import { PUSHED_SCREEN_TITLES } from '@/features/navigation/pushedScreens';
import { StackHeader } from '@/features/navigation/StackHeader';
import { FontGate } from '@/theme/FontGate';
import { colors, fonts, fontSizes } from '@/theme/tokens';

// A deep link to a pushed screen (job, application, settings...) still has the tabs underneath, so Back works (D32).
export const unstable_settings = { anchor: '(tabs)' };

// Splash stays until fonts are loaded and the stored session has been checked (FontGate holdSplash).
void SplashScreen.preventAutoHideAsync();
initSentry(getEnv());
api.setErrorReporter(reportApiError);

export default function RootLayout() {
  const status = useSession((s) => s.status);

  useEffect(() => {
    void useSession.getState().restore();
    // D36 item 8: was the first-time setup done on this phone, and which role and city were picked.
    void loadFirstRun();
    // Preview builds only, once per install (Phase 3 acceptance): one event to prove Sentry works on a real phone.
    void sendInstallCheckEvent(secureStorage);
    const stopOnline = setupOnlineManager();
    const stopFocus = setupFocusManager();
    // Sign-out (button, expired token, 401): drop every cached query and the search state of that user.
    const stopClearing = useSession.subscribe((state, prev) => {
      if (prev.status === 'signedIn' && state.status === 'signedOut') {
        appQueryClient.clear();
        useFilterStore.getState().resetAll();
        // The role and city picked in the first-time setup belong to this phone, not to the account.
        applyFirstRunPrefs();
      }
      // A guest's job lists came without match scores (the server adds them only for a signed-in candidate): fetch again.
      if (prev.status === 'signedOut' && state.status === 'signedIn') {
        void appQueryClient.invalidateQueries({ queryKey: ['jobs'] });
      }
    });
    return () => {
      stopOnline();
      stopFocus();
      stopClearing();
    };
  }, []);

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={appQueryClient}>
        <FontGate holdSplash={status === 'restoring'}>
          <ToastProvider>
            {/* PLAN.md §2 "Auth": the (tabs) and (auth) layouts redirect by session status, deep links included.
                While restoring they render nothing and the splash stays on top. */}
            <UpdateGate>
              <PushListener />
              {/* D32: pushed screens get a stack header (back chevron + title); the tabs and the auth screens draw
                  their own chrome. Review 2026-12-19: that header is StackHeader, the tabs' TopBar twin (same 52-pt
                  row, title ~14 dp after the chevron); the native one was taller with a ~37 dp gap. */}
              <Stack
                screenOptions={{
                  headerShown: true,
                  header: (props) => <StackHeader {...props} />,
                  headerBackButtonDisplayMode: 'minimal',
                  headerTintColor: colors.brand,
                  headerShadowVisible: false,
                  headerStyle: { backgroundColor: colors.surface },
                  // Client 2026-12-18: the same 20-pt semibold title as the tab TopBar (one header system). The native
                  // header takes family, size and colour only (no tracking).
                  headerTitleStyle: {
                    fontFamily: fonts.semibold,
                    fontSize: fontSizes['2xl'].fontSize,
                    color: colors.foreground,
                  },
                  contentStyle: { backgroundColor: colors.background },
                }}
              >
                <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                {/* D36 item 6: sign-in slides up over the screen the visitor was on, with a ✕. */}
                <Stack.Screen name="(auth)" options={AUTH_SCREEN_OPTIONS} />
                {/* Search filters: a bottom sheet (options per platform in features/navigation/filterSheetOptions). */}
                <Stack.Screen name="filters" options={filterSheetOptions} />
                {/* D36 item 8: the first-time setup, full screen; Back counts as Skip. */}
                <Stack.Screen name="welcome" options={{ headerShown: false, animation: 'fade' }} />
                {Object.entries(PUSHED_SCREEN_TITLES).map(([name, title]) => (
                  <Stack.Screen key={name} name={name} options={{ title }} />
                ))}
              </Stack>
            </UpdateGate>
          </ToastProvider>
        </FontGate>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
