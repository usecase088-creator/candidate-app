import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { SavedJobsScreen } from '@/features/jobs/screens/SavedJobsScreen';
import { colors } from '@/theme/tokens';

import { isMyJobsView, MyJobsSegments, type MyJobsView } from '../components/MyJobsSegments';
import { useApplications } from '../hooks/useApplications';
import { candidateAction } from '../logic/interview';
import { ApplicationsScreen } from './ApplicationsScreen';

/**
 * The "My jobs" tab (D36 item 2, client approved 2026-12-20; like Indeed): Saved · Applied · Interviews at the top.
 * Applied is the applications list with its status tabs (the default, so /applications links open it as before);
 * Interviews keeps the applications at the interview stage; Saved is the saved-jobs list. `?view=saved|applied|
 * interviews` opens a part directly.
 */
export function MyJobsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ view?: string }>();
  const asked = isMyJobsView(params.view) ? params.view : undefined;
  const [view, setView] = useState<MyJobsView>(asked ?? 'applied');
  // A link names its part (`?view=`). Review of 6b83470 (UX 6): it wins on every arrival, also when the same link came
  // before and the user then moved to another part; the param is then cleared so the tab button keeps the user's part.
  useFocusEffect(
    useCallback(() => {
      if (!asked) return;
      setView(asked);
      router.setParams({ view: undefined });
    }, [asked, router]),
  );

  // Client-eye review of e74ba69: Interviews shows how many invitations wait for an answer (same list as below).
  const apps = useApplications().data;
  const waiting = useMemo(
    () => (apps ?? []).filter((a) => candidateAction(a) === 'interview').length,
    [apps],
  );

  return (
    <View testID="myjobs.screen" style={styles.screen}>
      <MyJobsSegments value={view} onChange={setView} badges={{ interviews: waiting }} />
      <View style={styles.body}>
        {view === 'saved' ? (
          <SavedJobsScreen embedded />
        ) : view === 'interviews' ? (
          // Separate instances (review of 6b83470, bug 3): a status tab picked in Applied must not filter Interviews.
          <ApplicationsScreen key="interviews" only="interviews" />
        ) : (
          <ApplicationsScreen key="applied" />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  body: { flex: 1 },
});
