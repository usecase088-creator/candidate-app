import { useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { parseWebsiteDate } from '@/lib/dates';
import { colors, MIN_TOUCH, radius, spacing } from '@/theme/tokens';

import { toYmd } from './calendar/calendarModel';
import { DatePicker } from './datePicker';
import { FieldLabel } from './FieldLabel';
import { Icon } from './Icon';
import { AppText } from './Text';
import { TextButton } from './TextButton';

export { toYmd };

/** A saved date back to that local day (also the website's shorter YYYY-MM and YYYY); anything else is null. */
export const fromYmd = parseWebsiteDate;

const inWords = (d: Date) =>
  d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

/** Above this font scale the Clear link moves under the field instead of squeezing the date onto two lines. */
const STACK_ABOVE = 1.3;

export type DateFieldProps = {
  /** `{id}` the field, `{id}.clear`, `{id}.done` / `{id}.cancel` on the calendar sheet. */
  testID: string;
  label: string;
  helper?: string;
  /** YYYY-MM-DD or empty. */
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  minimumDate?: Date;
  maximumDate?: Date;
};

/** A date chosen in the app's own calendar sheet; the value stays YYYY-MM-DD like the website's. */
export function DateField({
  testID,
  label,
  helper,
  value,
  onChange,
  required,
  minimumDate,
  maximumDate,
}: DateFieldProps) {
  const [open, setOpen] = useState(false);
  const { fontScale } = useWindowDimensions();
  const stacked = fontScale > STACK_ABOVE;
  const day = fromYmd(value);
  const shown = day ? inWords(day) : '';
  const clearable = !!shown && !required;
  return (
    <View style={styles.container}>
      <FieldLabel testID={testID} label={label} required={required} />
      <View testID={`${testID}.row`} style={[styles.row, stacked && styles.rowStacked]}>
        <Pressable
          testID={testID}
          accessibilityRole="button"
          accessibilityLabel={`${label}, ${shown || 'not set'}`}
          accessibilityHint="Opens the calendar"
          onPress={() => setOpen(true)}
          style={[styles.field, stacked && styles.fieldStacked]}
        >
          <Icon
            name={{ ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }}
            size={18}
            tintColor={shown ? colors.brand : colors.mutedForeground}
          />
          <AppText
            testID={`${testID}.value`}
            color={shown ? 'foreground' : 'placeholder'}
            numberOfLines={1}
            style={styles.value}
          >
            {shown || 'Select date'}
          </AppText>
        </Pressable>
        {clearable ? (
          <TextButton
            testID={`${testID}.clear`}
            label="Clear"
            accessibilityLabel={`Clear ${label}`}
            onPress={() => onChange('')}
          />
        ) : null}
      </View>
      {helper ? (
        <AppText variant="caption" color="mutedForeground">
          {helper}
        </AppText>
      ) : null}
      <DatePicker
        testID={testID}
        visible={open}
        value={day ?? new Date()}
        minimumDate={minimumDate}
        maximumDate={maximumDate}
        onPick={(d) => onChange(toYmd(d))}
        onClose={() => setOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing['2'], alignSelf: 'stretch' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing['2'] },
  rowStacked: { flexDirection: 'column', alignItems: 'flex-start' },
  field: {
    flex: 1,
    // Never squeezed below a readable width by the Clear link: Clear wraps under at large text instead.
    minWidth: 160,
    minHeight: MIN_TOUCH,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing['2'],
    borderWidth: 1,
    // R3 a11y P2-5: at-rest outline at 3:1.
    borderColor: colors.controlBorder,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing['3'],
    paddingVertical: spacing['3'],
  },
  fieldStacked: { flex: 0, alignSelf: 'stretch' },
  value: { flexShrink: 1 },
});
