import { SignInPrompt } from '@/features/auth/components/SignInPrompt';
import { useIsSignedIn } from '@/features/auth/sessionStore';
import { MyJobsScreen } from '@/features/applications/screens/MyJobsScreen';

export default function Applications() {
  const signedIn = useIsSignedIn();
  if (!signedIn) {
    return <SignInPrompt testID="applications.signin" title="Sign in to see your jobs" heading="/applications" />;
  }
  // D36 item 2: the tab is "My jobs" (Saved · Applied · Interviews).
  return <MyJobsScreen />;
}
