import { HomeScreen } from '@/features/jobs/screens/HomeScreen';
import { useFirstRunGate } from '@/features/onboarding/useFirstRunGate';

export default function Home() {
  // D36 item 8: a fresh install opens the first-time setup over Home, once.
  useFirstRunGate();
  return <HomeScreen />;
}
