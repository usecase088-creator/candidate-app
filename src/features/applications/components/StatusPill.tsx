// The status label (website: statusPillClass). A `Pill` in the website colour of the stage (Raj 2026-12-12):
// indigo = interview, amber = documents, green = offer and joining, sky = reviewed, muted = applied, red = closed.
import { StyleSheet, View } from 'react-native';

import { Pill } from '@/components/ui/Pill';

import { statusLabel, statusTone } from '../logic/status';

export function StatusPill({
  testID = 'application.statusPill',
  status,
}: {
  testID?: string;
  status: string;
}) {
  const label = statusLabel(status);
  return (
    <View testID={testID} accessible accessibilityLabel={`Status: ${label}`} style={styles.wrap}>
      <Pill testID={`${testID}.pill`} label={label} tone={statusTone(status)} />
    </View>
  );
}

const styles = StyleSheet.create({ wrap: { alignSelf: 'flex-start' } });
