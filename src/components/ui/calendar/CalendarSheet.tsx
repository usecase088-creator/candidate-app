// The app's own date picker: one themed calendar sheet on every platform (the system dialogs looked foreign on
// Android, overflowed on iOS and could not be styled). Fits 320 pt; the grid is always 6 rows so the sheet never jumps.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  Keyframe,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { SymbolViewProps } from 'expo-symbols';

import { colors, radius, spacing } from '@/theme/tokens';

import { Button } from '../Button';
import type { DatePickerProps } from '../datePickerTypes';
import { Icon } from '../Icon';
import { PressableScale } from '../PressableScale';
import { AppText } from '../Text';
import {
  addMonths,
  clampDate,
  initialMonth,
  isDisabled,
  type MonthRef,
  monthGrid,
  monthInYear,
  monthOutOfRange,
  monthTitle,
  MONTHS,
  sameDay,
  WEEKDAYS,
  yearRange,
} from './calendarModel';

const ARROW = 44;
const SLIDE = 24;
const OPEN_MS = 250;
const CLOSE_MS = 150;
const MONTH_MS = 220;

/** Origin-aware open: the sheet rises and grows into place instead of appearing from nowhere. */
const ENTER_SHEET = new Keyframe({
  0: { opacity: 0, transform: [{ translateY: SLIDE }, { scale: 0.96 }] },
  100: { opacity: 1, transform: [{ translateY: 0 }, { scale: 1 }], easing: Easing.out(Easing.cubic) },
}).duration(OPEN_MS);

const ENTER_BACKDROP = new Keyframe({ 0: { opacity: 0 }, 100: { opacity: 1 } }).duration(OPEN_MS);

/** Mounted on each opening so it starts at the field's current date; unmounted after the close animation. */
export function CalendarSheet(props: DatePickerProps) {
  return props.visible ? <Sheet {...props} /> : null;
}

function Sheet({ testID, value, onPick, onClose, maximumDate, minimumDate }: DatePickerProps) {
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const today = useMemo(() => new Date(), []);
  const [selected, setSelected] = useState<Date>(() => clampDate(value, minimumDate, maximumDate));
  const [month, setMonth] = useState<MonthRef>(() => initialMonth(value, minimumDate, maximumDate));
  const [years, setYears] = useState(false);

  // Open: the sheet grows from the field (rise + scale + fade, an entering animation). Close: `progress` runs
  // 1 -> 0 faster, and the sheet unmounts when it is done.
  const progress = useSharedValue(1);
  // The close animation may outlive the sheet (the screen is left mid-close): never report a close after unmount.
  const alive = useRef(true);
  useEffect(
    () => () => {
      alive.current = false;
    },
    [],
  );
  const finishClose = useCallback(() => {
    if (alive.current) onClose();
  }, [onClose]);

  const close = useCallback(() => {
    if (reduceMotion) {
      onClose();
      return;
    }
    progress.set(
      withTiming(0, { duration: CLOSE_MS, easing: Easing.in(Easing.quad) }, (finished) => {
        if (finished) runOnJS(finishClose)();
      }),
    );
  }, [finishClose, onClose, progress, reduceMotion]);

  const backdropStyle = useAnimatedStyle(() => ({ opacity: progress.get() }));
  const sheetStyle = useAnimatedStyle(() => {
    const p = progress.get();
    return {
      opacity: p,
      transform: [{ translateY: (1 - p) * SLIDE }, { scale: 0.96 + 0.04 * p }],
    };
  });

  // Month change: the grid slides out of the way of the direction of travel and fades back in.
  const slide = useSharedValue(0);
  const fade = useSharedValue(1);
  const gridStyle = useAnimatedStyle(() => ({
    opacity: fade.get(),
    transform: [{ translateX: slide.get() }],
  }));

  const goTo = useCallback(
    (next: MonthRef, direction: -1 | 0 | 1) => {
      setMonth(next);
      if (reduceMotion || direction === 0) return;
      slide.set(direction * SLIDE);
      fade.set(0);
      slide.set(withTiming(0, { duration: MONTH_MS, easing: Easing.out(Easing.cubic) }));
      fade.set(withTiming(1, { duration: MONTH_MS, easing: Easing.out(Easing.cubic) }));
    },
    [fade, reduceMotion, slide],
  );

  const prevDisabled = monthOutOfRange(addMonths(month, -1), minimumDate, maximumDate);
  const nextDisabled = monthOutOfRange(addMonths(month, 1), minimumDate, maximumDate);
  const cells = useMemo(() => monthGrid(month), [month]);
  const yearList = useMemo(
    () => yearRange(minimumDate, maximumDate, today),
    [maximumDate, minimumDate, today],
  );

  return (
    <Modal transparent animationType="none" visible onRequestClose={close} statusBarTranslucent>
      <Animated.View style={styles.fill} entering={reduceMotion ? undefined : ENTER_BACKDROP}>
        <Animated.View style={[styles.backdrop, backdropStyle]}>
          <Pressable
            testID={`${testID}.backdrop`}
            style={styles.fill}
            onPress={close}
            accessibilityRole="button"
            accessibilityLabel="Close the calendar"
          />
        </Animated.View>
      </Animated.View>
      <Animated.View style={styles.sheetSlot} entering={reduceMotion ? undefined : ENTER_SHEET}>
        <Animated.View
          testID="calendar.sheet"
          style={[styles.sheet, { paddingBottom: insets.bottom + spacing['4'] }, sheetStyle]}
          accessibilityViewIsModal
        >
          <View style={styles.grabber} />
          <View style={styles.header}>
            <ArrowButton
              testID="calendar.prev"
              label="Previous month"
              name={{ ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' }}
              disabled={prevDisabled}
              onPress={() => goTo(addMonths(month, -1), -1)}
            />
            <PressableScale
              testID="calendar.title"
              accessibilityRole="button"
              accessibilityLabel={`${monthTitle(month)}, ${years ? 'hide' : 'choose'} the year`}
              accessibilityState={{ expanded: years }}
              onPress={() => setYears((v) => !v)}
              style={styles.titleButton}
            >
              <AppText variant="heading" numberOfLines={1}>
                {monthTitle(month)}
              </AppText>
              <Icon
                name={{ ios: 'chevron.down', android: 'expand_more', web: 'expand_more' }}
                size={16}
                tintColor={colors.mutedForeground}
                style={years ? styles.flipped : undefined}
              />
            </PressableScale>
            <ArrowButton
              testID="calendar.next"
              label="Next month"
              name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
              disabled={nextDisabled}
              onPress={() => goTo(addMonths(month, 1), 1)}
            />
          </View>

          {years ? (
            <ScrollView
              testID="calendar.years"
              style={styles.years}
              contentContainerStyle={styles.yearsContent}
              showsVerticalScrollIndicator={false}
              // Opens scrolled near the current year (3 rows of 4 above it).
              contentOffset={{
                x: 0,
                y: Math.max(0, Math.floor(yearList.indexOf(month.year) / 4) - 3) * YEAR_ROW,
              }}
            >
              {yearList.map((y) => {
                const active = y === month.year;
                return (
                  <Pressable
                    key={y}
                    testID={`calendar.year.${y}`}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={`${y}`}
                    onPress={() => {
                      setYears(false);
                      goTo(monthInYear(month, y, minimumDate, maximumDate), 0);
                    }}
                    style={[styles.year, active && styles.yearActive]}
                  >
                    <AppText variant="rowTitle" color={active ? 'surface' : 'foreground'} tabular>
                      {y}
                    </AppText>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : (
            <>
              <View style={styles.weekdays}>
                {WEEKDAYS.map((d) => (
                  <View key={d} style={styles.cell}>
                    <AppText variant="caption" color="mutedForeground" align="center">
                      {d}
                    </AppText>
                  </View>
                ))}
              </View>
              <Animated.View testID="calendar.grid" style={[styles.grid, gridStyle]}>
                {cells.map((cell) => {
                  const disabled = isDisabled(cell.date, minimumDate, maximumDate);
                  const active = sameDay(cell.date, selected);
                  const isToday = sameDay(cell.date, today);
                  return (
                    <View key={cell.ymd} style={styles.cell}>
                      <Pressable
                        testID={`calendar.day.${cell.ymd}`}
                        accessibilityRole="button"
                        accessibilityLabel={`${cell.date.getDate()} ${MONTHS[cell.date.getMonth()]} ${cell.date.getFullYear()}`}
                        accessibilityState={{ selected: active, disabled }}
                        disabled={disabled}
                        onPress={() => setSelected(cell.date)}
                        style={[
                          styles.day,
                          active && styles.dayActive,
                          !active && isToday && styles.dayToday,
                        ]}
                      >
                        <AppText
                          variant="rowTitle"
                          tabular
                          maxFontSizeMultiplier={1.3}
                          color={
                            active
                              ? 'surface'
                              : disabled
                                ? 'placeholder'
                                : cell.inMonth
                                  ? 'foreground'
                                  : 'mutedForeground'
                          }
                        >
                          {cell.date.getDate()}
                        </AppText>
                      </Pressable>
                    </View>
                  );
                })}
              </Animated.View>
            </>
          )}

          <View style={styles.actions}>
            <Button testID={`${testID}.cancel`} label="Cancel" variant="outline" onPress={close} />
            <Button
              testID={`${testID}.done`}
              label="Done"
              onPress={() => {
                onPick(selected);
                close();
              }}
            />
          </View>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

type ArrowProps = {
  testID: string;
  label: string;
  name: SymbolViewProps['name'];
  disabled: boolean;
  onPress: () => void;
};

function ArrowButton({ testID, label, name, disabled, onPress }: ArrowProps) {
  return (
    <PressableScale
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      haptic="selection"
      style={[styles.arrow, disabled && styles.arrowDisabled]}
    >
      <Icon name={name} size={20} tintColor={disabled ? colors.placeholder : colors.foreground} />
    </PressableScale>
  );
}

const YEAR_ROW = 44 + spacing['2'];

const styles = StyleSheet.create({
  fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  backdrop: { flex: 1, backgroundColor: colors.overlay },
  sheetSlot: { marginTop: 'auto' },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingHorizontal: spacing['4'],
    paddingTop: spacing['2'],
    gap: spacing['3'],
  },
  grabber: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: radius.full,
    backgroundColor: colors.border,
    marginBottom: spacing['1'],
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  titleButton: {
    flex: 1,
    minHeight: ARROW,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing['1'],
    paddingHorizontal: spacing['2'],
  },
  flipped: { transform: [{ rotate: '180deg' }] },
  arrow: {
    width: ARROW,
    height: ARROW,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  arrowDisabled: { opacity: 0.5 },
  weekdays: { flexDirection: 'row' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  // 7 per row by percentage so 320 pt wide phones get 41 pt cells and nothing wraps to an 8th column.
  cell: { width: `${100 / 7}%`, aspectRatio: 1, alignItems: 'center', justifyContent: 'center', padding: 2 },
  day: {
    flex: 1,
    alignSelf: 'stretch',
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayActive: { backgroundColor: colors.brand },
  dayToday: { borderWidth: 1.5, borderColor: colors.brand },
  years: { maxHeight: 6 * YEAR_ROW },
  yearsContent: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing['2'] },
  year: {
    width: '23%',
    flexGrow: 1,
    minHeight: 44,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  yearActive: { backgroundColor: colors.brand },
  actions: { flexDirection: 'row', gap: spacing['3'], marginTop: spacing['1'] },
});
