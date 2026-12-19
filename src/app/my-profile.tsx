import { RequireSession } from '@/features/auth/RequireSession';
import { MyProfileScreen } from '@/features/profile/screens/MyProfileScreen';

/** D36 item 3: the full profile, pushed from the Profile hub. */
export default function MyProfileRoute() {
  return (
    <RequireSession>
      <MyProfileScreen />
    </RequireSession>
  );
}
