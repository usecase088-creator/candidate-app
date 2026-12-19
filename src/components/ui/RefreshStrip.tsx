// Pull-to-refresh, the premium way (client review 2026-12-18, point 6). The native control stays (its gesture is the
// one users know) but brand-tinted and small, and it only spins after the user actually pulled. A refetch the app
// starts itself (focus, reconnect, a mutation) shows a thin 2-pt brand strip at the top edge instead of popping
// the grey Android disc: that disc was the "reload button" the client wanted gone.
import { type ReactElement, useState } from 'react';
import { Platform, RefreshControl, StyleSheet, View } from 'react-native';

import { colors } from '@/theme/tokens';

import { LoaderBar } from './Loader';

export function useBrandRefresh(
  refreshing: boolean,
  onRefresh: () => void,
): { refreshControl: ReactElement; pulled: boolean } {
  const [pulled, setPulled] = useState(false);
  // Derived during render: the pull is over when the refetch ends.
  const [prevRefreshing, setPrevRefreshing] = useState(refreshing);
  if (prevRefreshing !== refreshing) {
    setPrevRefreshing(refreshing);
    if (!refreshing) setPulled(false);
  }
  const refreshControl = (
    <RefreshControl
      refreshing={pulled && refreshing}
      onRefresh={() => {
        setPulled(true);
        onRefresh();
      }}
      tintColor={colors.brand}
      colors={[colors.brand]}
      progressBackgroundColor={colors.surface}
      size={Platform.OS === 'android' ? 'default' : undefined}
    />
  );
  return { refreshControl, pulled };
}

/** The strip. Pinned to the top edge of the list's container (which needs `position: relative`, the default). */
export function RefreshStrip({ testID, visible }: { testID: string; visible: boolean }) {
  if (!visible) return null;
  return (
    <View testID={testID} pointerEvents="none" style={styles.strip}>
      <LoaderBar testID={`${testID}.bar`} />
    </View>
  );
}

const styles = StyleSheet.create({
  strip: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 1 },
});
