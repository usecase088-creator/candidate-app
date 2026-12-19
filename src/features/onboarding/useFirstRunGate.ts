import { useIsFocused, useRouter } from 'expo-router';
import { useEffect } from 'react';

import { useFirstRun } from './firstRun';

/**
 * D36 item 8: on a fresh install, Home opens the setup once per app session. Only while Home is on screen, so a link
 * straight to a job on the first start opens the job (the setup waits until the visitor comes to Home). Closed with
 * Back, it stays closed until the next start; only Skip and Continue end it for good.
 */
export function useFirstRunGate(): void {
  const router = useRouter();
  const focused = useIsFocused();
  const status = useFirstRun((s) => s.status);
  const opened = useFirstRun((s) => s.opened);
  useEffect(() => {
    if (!focused || status !== 'needed' || opened) return;
    useFirstRun.setState({ opened: true });
    router.push('/welcome');
  }, [focused, status, opened, router]);
}
