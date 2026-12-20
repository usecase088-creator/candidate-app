import { SignInPrompt } from '@/features/auth/components/SignInPrompt';
import { useIsSignedIn } from '@/features/auth/sessionStore';
import { AboutFooter, MoreLinks } from '@/features/profile/components/MoreSection';
import { ProfileHubScreen } from '@/features/profile/screens/ProfileHubScreen';

export default function Profile() {
  const signedIn = useIsSignedIn();
  if (!signedIn) {
    // Review of 6b83470 (UX 10): a guest still reaches About, the policies and Support (store review).
    return (
      <SignInPrompt testID="profile.signin" title="Sign in to see your profile" heading="/profile">
        <MoreLinks />
        <AboutFooter />
      </SignInPrompt>
    );
  }
  return <ProfileHubScreen />;
}
