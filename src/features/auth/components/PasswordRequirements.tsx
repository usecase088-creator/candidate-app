import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/ui/Icon';
import { AppText } from '@/components/ui/Text';
import { colors, spacing } from '@/theme/tokens';

/** Website wording and rules (auth.tsx sign-up and auth_.forgot-password.tsx reset step). */
const REQUIREMENTS: { label: string; met: (p: string) => boolean }[] = [
  { label: 'At least 8 characters long', met: (p) => p.length >= 8 },
  { label: 'At least one uppercase letter (A-Z)', met: (p) => /[A-Z]/.test(p) },
  { label: 'At least one lowercase letter (a-z)', met: (p) => /[a-z]/.test(p) },
  { label: 'At least one special character (e.g. @, #, $, etc.)', met: (p) => /[^A-Za-z0-9]/.test(p) },
];

const MET = { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' } as const;
const OPEN = { ios: 'circle', android: 'radio_button_unchecked', web: 'radio_button_unchecked' } as const;
const ICON_SIZE = 14;

/**
 * Client review D35 (g05): the password rules as live check rows under the field (no dashed box, no title). Each
 * turns green with a tick once the typed password meets it. testIDs `{prefix}.requirements`,
 * `{prefix}.requirement.{i}` and `{prefix}.requirement.{i}.icon`.
 */
export function PasswordRequirements({ testIDPrefix, value = '' }: { testIDPrefix: string; value?: string }) {
  return (
    <View testID={`${testIDPrefix}.requirements`} style={styles.requirements}>
      {REQUIREMENTS.map((r, i) => {
        const met = r.met(value);
        return (
          <View
            key={r.label}
            testID={`${testIDPrefix}.requirement.${i}`}
            accessible
            accessibilityLabel={`${r.label}, ${met ? 'met' : 'not met'}`}
            style={styles.requirement}
          >
            <Icon
              testID={`${testIDPrefix}.requirement.${i}.icon`}
              name={met ? MET : OPEN}
              size={ICON_SIZE}
              tintColor={met ? colors.successText : colors.mutedForeground}
            />
            <AppText variant="caption" color={met ? 'successText' : 'mutedForeground'} style={styles.flex}>
              {r.label}
            </AppText>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  requirement: { flexDirection: 'row', alignItems: 'center', gap: spacing['2'] },
  flex: { flex: 1 },
  requirements: { gap: spacing['1'], marginTop: -spacing['2'] },
});
