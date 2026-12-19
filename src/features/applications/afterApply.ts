// D36 item 7 (client, like Naukri): after a successful apply the user goes back to Search, which still holds the search
// he had chosen (filterStore), and keeps applying from there. The success toast links to the new application.
import { router } from 'expo-router';

import type { ToastAction } from '@/components/ui/Toast';

/** "View" on the success toast: the new application, or My Applications when the id is not known. */
export function viewApplicationAction(applicationId: string | undefined): ToastAction {
  return {
    label: 'View',
    onPress: () =>
      applicationId
        ? router.push({ pathname: '/application/[id]', params: { id: applicationId } })
        : router.push('/applications'),
  };
}

/** Close the job and apply screens and open the Search tab. */
export function leaveToSearch() {
  router.navigate('/search');
}
