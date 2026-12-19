import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { SavedJobsScreen } from '@/features/jobs/screens/SavedJobsScreen';
import { colors } from '@/theme/tokens';

import { isMyJobsView, MyJobsSegments, type MyJobsView } from '../components/MyJobsSegments';
import { ApplicationsScreen } from './ApplicationsScreen';

/**
 * The "My jobs" tab (D36 item 2, client approved 2026-12-20; like Indeed): Saved · Applied · Interviews at the top.
 * Applied is the applications list with its status tabs (the default, so /applications links open it as before);
 * Interviews keeps the applications at the interview stage; Saved is the saved-jobs list. `?view=saved|applied|
 * interviews` opens a part directly.
 */
export function MyJobsScreen() {
  const params = useLocalSearchParams<{ view?: string }>();
  const asked = isMyJobsView(params.view) ? params.view : undefined;
  const [view, setView] = useState<MyJobsView>(asked ?? 'applied');
  // A new `?view=` (a link while the tab is open) switches the part; adjusted while rendering, not in an effect.
  const [lastAsked, setLastAsked] = useState(asked);
  if (asked !== lastAsked) {
    setLastAsked(asked);
    if (asked) setView(asked);
  }

  return (
    <View testID="myjobs.screen" style={styles.screen}>
      <MyJobsSegments value={view} onChange={setView} />
      <View style={styles.body}>
        {view === 'saved' ? (
          <SavedJobsScreen embedded />
        ) : view === 'interviews' ? (
          <ApplicationsScreen only="interviews" />
        ) : (
          <ApplicationsScreen />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  body: { flex: 1 },
});
