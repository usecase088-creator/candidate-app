// D36 item 6: one way out of the sign-in screens. The ✕ on Sign in, Create account and Forgot password closes the whole
// sign-in pop-up (not just the top screen) and returns to the screen under it, e.g. the job the visitor was on.
import { router, useNavigation } from 'expo-router';
import { createContext, type ReactNode, useCallback, useContext } from 'react';

import { useSession } from './sessionStore';
import { takeSignInTarget } from './signInGate';

const CloseSignIn = createContext<() => void>(() => undefined);

/**
 * Given by the (auth) layout. `useNavigation()` there is the root stack's entry for the whole sign-in group, so going
 * back pops Sign in, Create account and Forgot password together. Nothing under it (the app opened on sign-in, or a
 * session that ended replaced the tabs): Home.
 */
export function CloseSignInProvider({ children }: { children: ReactNode }) {
  const navigation = useNavigation();
  const close = useCallback(() => {
    // Ends the "you were signed out" state, so the tabs stop sending this visitor back here, and drops the target.
    useSession.setState({ signOutReason: undefined, signOutMessage: undefined });
    takeSignInTarget();
    if (navigation.canGoBack()) navigation.goBack();
    else router.replace('/');
  }, [navigation]);
  return <CloseSignIn.Provider value={close}>{children}</CloseSignIn.Provider>;
}

export function useCloseSignIn(): () => void {
  return useContext(CloseSignIn);
}
