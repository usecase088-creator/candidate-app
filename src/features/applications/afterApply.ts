// D36 item 7 (client, like Naukri): after a successful apply the user goes back to Search, which still holds the search
// he had chosen (filterStore), and keeps applying from there. The success toast links to the new application.
import { router } from 'expo-router';
import { useEffect } from 'react';

import { PROGRESS } from '@/components/ui/Button';
import type { ToastAction } from '@/components/ui/Toast';

/** My jobs on its Applied part (review of 6b83470, UX 6: a bare /applications kept whichever part was left open). */
export const MY_JOBS_APPLIED = { pathname: '/applications', params: { view: 'applied' } } as const;

/** "View" on the success toast: the new application, or My jobs → Applied when the id is not known. */
export function viewApplicationAction(applicationId: string | undefined): ToastAction {
  return {
    label: 'View',
    onPress: () =>
      applicationId
        ? router.push({ pathname: '/application/[id]', params: { id: applicationId } })
        : router.navigate(MY_JOBS_APPLIED),
  };
}

/**
 * Close the job and apply screens and open the Search tab. Review of 6b83470 (bug 1): `navigate('/search')` from a
 * pushed screen pushed a second copy of the tabs over them, so Back reopened the apply screen; `dismissTo` pops back to
 * the tabs that are already there.
 */
/** Pop back to the tabs onto `href`; with nothing pushed (`dismissTo` would do nothing) navigate instead. */
function closeTo(href: Parameters<typeof router.navigate>[0]) {
  if (router.canDismiss()) router.dismissTo(href);
  else router.navigate(href);
}

export function leaveToSearch() {
  // `applied`: Search keeps the keyboard closed under the "Application submitted! · View" toast.
  closeTo({ pathname: '/search', params: { applied: '1' } });
}

/**
 * After a good submit the button shows its check for a moment, then Search opens. Review of 6b83470 (bug 6): the wait
 * is a timer this hook clears when the screen goes away, so going Back in that moment is not followed by a jump to
 * Search (used by Quick Apply, Upload and the form).
 */
export function useLeaveToSearchAfter(submitted: boolean) {
  useEffect(() => {
    if (!submitted) return;
    const t = setTimeout(leaveToSearch, PROGRESS.successMs);
    return () => clearTimeout(t);
  }, [submitted]);
}

/** Open My jobs → Applied from anywhere, closing pushed screens instead of stacking a second copy of the tabs. */
export function openMyJobs() {
  closeTo(MY_JOBS_APPLIED);
}
