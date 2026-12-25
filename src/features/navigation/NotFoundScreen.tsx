import { useRouter } from 'expo-router';

import { EmptyState } from '@/components/ui/EmptyState';
import { Screen } from '@/components/ui/Screen';

const ICON = { ios: 'questionmark.circle', android: 'link_off', web: 'link_off' } as const;

/**
 * A link to a page the app does not have (an old or mistyped one). The website's 404 page is a picture and one button,
 * "Go to opportunities"; without this route expo-router shows its black "Unmatched Route" developer screen.
 */
export function NotFoundScreen() {
  const router = useRouter();
  return (
    <Screen testID="notFound.screen">
      <EmptyState
        testID="notFound"
        icon={ICON}
        title="We could not find this page"
        message="The link may be old or mistyped."
        action={{ label: 'Go to opportunities', onPress: () => router.dismissTo('/') }}
      />
    </Screen>
  );
}
