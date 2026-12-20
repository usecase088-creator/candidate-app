import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { StyleSheet } from 'react-native';

import { Icon } from '@/components/ui/Icon';
import { ListGroup } from '@/components/ui/ListGroup';
import { ListRow } from '@/components/ui/ListRow';
import { Screen } from '@/components/ui/Screen';
import { AppText } from '@/components/ui/Text';
import { PushSettings } from '@/features/push/PushSettings';
import { colors, spacing } from '@/theme/tokens';

const ICONS = {
  delete: { ios: 'trash', android: 'delete', web: 'delete' },
} as const;
const ICON_SIZE = 24;
const ROW_INSET = spacing['4'] + ICON_SIZE + spacing['3'];

/**
 * Settings (D32): grouped lists. Notifications (push) and Account (Delete account as a red-text row with its note as
 * the footer). The legal links and Sign out live on the Profile hub only (review of 6b83470, UX 8: no duplicates).
 */
export function SettingsScreen() {
  const router = useRouter();
  return (
    <Screen testID="settings.screen" scroll padded={false}>
      <PushSettings />
      <ListGroup
        testID="settings.group.account"
        header="Account"
        separatorInset={ROW_INSET}
        footer="Deletes your profile, CV, photo, documents and saved jobs. Your applications stay with the hospitals."
      >
        <ListRow
          testID="settings.delete"
          title="Delete account"
          destructive
          leading={<Icon testID="settings.delete.icon" name={ICONS.delete} size={ICON_SIZE} tintColor={colors.errorText} />}
          trailing="none"
          onPress={() => router.push('/delete-account')}
        />
      </ListGroup>
      <AppText
        testID="settings.version"
        variant="caption"
        color="mutedForeground"
        align="center"
        style={styles.version}
      >
        {`Version ${Constants.expoConfig?.version ?? ''}`}
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  version: { marginTop: spacing['8'], marginBottom: spacing['6'] },
});
