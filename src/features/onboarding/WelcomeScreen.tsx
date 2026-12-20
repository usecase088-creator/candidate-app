import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { BrandMark } from '@/components/ui/BrandMark';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { Screen } from '@/components/ui/Screen';
import { Skeleton } from '@/components/ui/Skeleton';
import { AppText } from '@/components/ui/Text';
import { TextButton } from '@/components/ui/TextButton';
import { useJobs } from '@/features/jobs/hooks/useJobsData';
import { categoriesOf, citiesOf } from '@/features/jobs/logic/filter';
import { radius, spacing } from '@/theme/tokens';

import { finishFirstRun } from './firstRun';

/** The most common cities first would need counts; the list is short, so a few, alphabetical, is enough. */
const MAX_CITIES = 12;

/**
 * D36 item 8 (client approved 2026-12-20): the first-time setup, opened once over Home. One role and one city, both
 * optional, taken from the jobs on the site; Continue keeps them for Home and Search, Skip keeps nothing. The system
 * Back only closes it for this session (useFirstRunGate), so it never comes back in a loop.
 */
export function WelcomeScreen() {
  const router = useRouter();
  const jobs = useJobs();
  const roles = useMemo(() => categoriesOf(jobs.data ?? []), [jobs.data]);
  const cities = useMemo(() => citiesOf(jobs.data ?? []).slice(0, MAX_CITIES), [jobs.data]);
  const [role, setRole] = useState<string | null>(null);
  const [city, setCity] = useState('');

  const leave = (prefs: Parameters<typeof finishFirstRun>[0]) => {
    void finishFirstRun(prefs);
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  return (
    <Screen testID="welcome.screen" scroll>
      <View style={styles.page}>
        <View style={styles.top}>
          <BrandMark testID="welcome.brand" />
          <TextButton testID="welcome.skip" label="Skip" accessibilityLabel="Skip" onPress={() => leave(null)} />
        </View>
        <View style={styles.group}>
          <AppText variant="display" accessibilityRole="header">
            Welcome to ApronHanger
          </AppText>
          <AppText color="mutedForeground">
            Pick your role and city to start with: Home shows jobs for your role, and Search starts in your city. You
            can change both any time.
          </AppText>
        </View>

        <View style={styles.group}>
          <AppText variant="rowTitle" accessibilityRole="header">
            Your role
          </AppText>
          <Choices
            testID="welcome.role"
            loading={jobs.isPending}
            values={roles}
            selected={role}
            onPick={(v) => setRole((r) => (r === v ? null : v))}
          />
        </View>
        <View style={styles.group}>
          <AppText variant="rowTitle" accessibilityRole="header">
            Preferred city
          </AppText>
          <Choices
            testID="welcome.city"
            loading={jobs.isPending}
            values={cities}
            selected={city || null}
            onPick={(v) => setCity((c) => (c === v ? '' : v))}
          />
        </View>

        <View style={styles.footer}>
          <Button testID="welcome.continue" label="Continue" onPress={() => leave({ category: role, city })} />
        </View>
      </View>
    </Screen>
  );
}

function Choices({
  testID,
  loading,
  values,
  selected,
  onPick,
}: {
  testID: string;
  loading: boolean;
  values: string[];
  selected: string | null;
  onPick: (v: string) => void;
}) {
  if (loading) {
    return (
      <View testID={`${testID}.loading`} style={styles.chips} accessible accessibilityLabel="Loading">
        {[72, 96, 64, 88].map((w) => (
          <Skeleton key={w} width={w} height={32} radius={radius.full} />
        ))}
      </View>
    );
  }
  if (values.length === 0) {
    return (
      <AppText testID={`${testID}.none`} variant="secondary" color="mutedForeground">
        No choices yet. You can skip this step.
      </AppText>
    );
  }
  return (
    <View testID={testID} style={styles.chips}>
      {values.map((v) => (
        <Chip
          key={v}
          testID={`${testID}.${v}`}
          label={v}
          role="radio"
          selected={selected === v}
          onPress={() => onPick(v)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, gap: spacing['6'] },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing['3'] },
  group: { gap: spacing['3'] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing['2'] },
  footer: { marginTop: 'auto' },
});
