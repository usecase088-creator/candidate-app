import { HeaderHeightContext, HeaderShownContext } from 'expo-router/react-navigation';
import { StatusBar } from 'expo-status-bar';
import {
  type ComponentRef,
  createContext,
  type ReactElement,
  type ReactNode,
  useContext,
  useEffect,
  useRef,
} from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet } from 'react-native';
import { type Edge, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, spacing } from '@/theme/tokens';

import { keyboardBehavior, keyboardOffset } from './keyboardBehavior';
import { OfflineBanner, useOnline } from './OfflineBanner';
import { useKeyboardScroll } from './useKeyboardScroll';
import { useScreenFocused } from './useScreenFocused';

export type ScreenProps = {
  testID: string;
  children: ReactNode;
  /** Forms and long content: scrolls, and stays scrollable at font scale 2 and 320 pt width. */
  scroll?: boolean;
  /** Tab screens pass none: the top bar takes the top edge and the tab bar the bottom one. */
  edges?: Edge[];
  padded?: boolean;
  /** When this value changes the scroll view jumps back to the top (a new step of a form). */
  scrollToTopKey?: unknown;
  /** Scroll mode: pull to refresh (useBrandRefresh) on the screen's own scroll view. */
  refreshControl?: ReactElement;
  /**
   * Status bar icons: dark on the theme background (D11, the default); light over a dark surface (Home's navy hero
   * while it is behind the status bar). Only the focused screen mounts its StatusBar (React Navigation's own advice:
   * the most recently mounted one wins), so with the four tabs mounted at once (lazy: false) the one on screen decides.
   */
  statusBarStyle?: 'light' | 'dark';
};

/**
 * How much of the top inset the screen's content must clear itself: the status bar height on a screen that paints from
 * y=0 (no header, no top edge: Home, D37) while nothing above the content takes it; 0 under a header, a top edge or
 * the offline banner. `null` outside a Screen.
 */
export const ContentTopInsetContext = createContext<number | null>(null);

/** The top inset a block at the top of the screen's content must clear (the safe-area inset outside any Screen). */
export function useContentTopInset(): number {
  const fromScreen = useContext(ContentTopInsetContext);
  const insets = useSafeAreaInsets();
  return fromScreen ?? insets.top;
}

/**
 * The KeyboardAvoidingView offset (R3 #3): on iOS the height of the native stack header the screen sits under (its
 * frame starts below it), 0 outside a stack with a header and on Android.
 */
export function useKeyboardOffset(): number {
  return keyboardOffset(useContext(HeaderHeightContext) ?? 0);
}

/**
 * Every screen's root: safe areas (Android is edge-to-edge), theme background, status bar icons (dark, D11, unless asked),
 * keyboard avoidance (scroll mode also brings the focused field above the keyboard) and the offline banner. testIDs: `{id}`, `{id}.keyboard`, `{id}.scroll`.
 */
export function Screen({
  testID,
  children,
  scroll = false,
  edges = ['top', 'bottom'],
  padded = true,
  scrollToTopKey,
  refreshControl,
  statusBarStyle = 'dark',
}: ScreenProps) {
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [scrollToTopKey]);
  const offset = useRef(0);
  const keyboardVerticalOffset = useKeyboardOffset();
  // Under a native stack header the header already sits below the status bar: padding the top inset again left an
  // empty band on every pushed screen (found on the phone). Tab screens (TopBar) and auth screens have no header.
  const headerShown = useContext(HeaderShownContext);
  const safeEdges = headerShown ? edges.filter((e) => e !== 'top') : edges;
  // Client-eye review 2026-12-25: a screen with no header that leaves the top edge paints under the status bar (Home,
  // D37). Whatever sits first must clear it: the offline banner when it shows, otherwise the content.
  const insets = useSafeAreaInsets();
  const online = useOnline();
  const underStatusBar = !headerShown && !safeEdges.includes('top');
  const bannerTopInset = underStatusBar ? insets.top : 0;
  const contentTopInset = underStatusBar && online ? insets.top : 0;
  const focused = useScreenFocused();
  useKeyboardScroll(
    (y) => scrollRef.current?.scrollTo({ y, animated: true }),
    () => offset.current,
  );

  const content = scroll ? (
    <ScrollView
      ref={scrollRef}
      testID={`${testID}.scroll`}
      onScroll={(e) => {
        offset.current = e.nativeEvent.contentOffset.y;
      }}
      scrollEventThrottle={16}
      keyboardShouldPersistTaps="handled"
      refreshControl={refreshControl}
      contentContainerStyle={[styles.scrollContent, padded && styles.padded]}
    >
      {children}
    </ScrollView>
  ) : (
    children
  );

  return (
    <SafeAreaView testID={testID} edges={safeEdges} style={styles.root}>
      {focused ? <StatusBar style={statusBarStyle} /> : null}
      <OfflineBanner topInset={bannerTopInset} />
      <ContentTopInsetContext.Provider value={contentTopInset}>
        <KeyboardAvoidingView
          testID={`${testID}.keyboard`}
          behavior={keyboardBehavior}
          keyboardVerticalOffset={keyboardVerticalOffset}
          style={[styles.flex, !scroll && padded && styles.padded]}
        >
          {content}
        </KeyboardAvoidingView>
      </ContentTopInsetContext.Provider>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  padded: { paddingHorizontal: spacing['4'], paddingVertical: spacing['4'] },
});
