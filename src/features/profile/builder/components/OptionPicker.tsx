import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { FieldLabel } from '@/components/ui/FieldLabel';
import { Icon } from '@/components/ui/Icon';
import { PickerSheet } from '@/components/ui/PickerSheet';
import { PressableScale } from '@/components/ui/PressableScale';
import { AppText } from '@/components/ui/Text';
import { colors, radius, spacing } from '@/theme/tokens';

type Props = {
  /** `builder.field.<key>`: the row; the panel's parts are `{testID}.sheet`, `.search`, `.option.<n>` (PickerSheet). */
  testID: string;
  label: string;
  /** Red asterisk after the label (FieldLabel, `{testID}.required`). */
  required?: boolean;
  hint?: string;
  value: string;
  options: readonly string[];
  onChange: (value: string) => void;
};

const DOWN = { ios: 'chevron.down', android: 'expand_more', web: 'expand_more' } as const;

/**
 * D32 single choice with many or long options (Role, State): a 48-pt picker row instead of 36 chips. D36 item 26
 * (client approved): it opens a bottom panel with a search box (was a check list in place). Choosing closes the
 * panel; choosing the current value clears it (as the chips did).
 */
export function OptionPicker({ testID, label, required, hint, value, options, onChange }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.group}>
      <FieldLabel testID={testID} label={label} required={required} />
      <PressableScale
        testID={testID}
        pressScale={1}
        accessibilityLabel={`${label}, ${value || 'Select'}`}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((o) => !o)}
        style={[styles.field, open && styles.fieldOpen]}
      >
        <AppText
          testID={`${testID}.value`}
          color={value ? 'foreground' : 'placeholder'}
          numberOfLines={2}
          style={styles.value}
        >
          {value || 'Select'}
        </AppText>
        <Icon name={DOWN} size={20} tintColor={colors.mutedForeground} />
      </PressableScale>
      {hint ? (
        <AppText variant="caption" color="mutedForeground">
          {hint}
        </AppText>
      ) : null}
      <PickerSheet
        testID={testID}
        title={label}
        visible={open}
        value={value}
        options={options}
        onPick={(option) => {
          onChange(value === option ? '' : option);
          setOpen(false);
        }}
        onClose={() => setOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing['1'] + spacing['0.5'] },
  field: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing['2'],
    paddingHorizontal: spacing['3'],
    paddingVertical: spacing['2'],
    borderRadius: radius.md,
    borderWidth: 1,
    // R3 a11y P2-5: at-rest outline at 3:1.
    borderColor: colors.controlBorder,
    backgroundColor: colors.surface,
  },
  fieldOpen: { borderWidth: 1.5, borderColor: colors.ring },
  value: { flex: 1 },
});
