import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useShallow } from 'zustand/react/shallow';

import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { Stepper } from '@/components/ui/Stepper';
import { AppText } from '@/components/ui/Text';
import { colors, glass, gradients, radius, shadows, spacing, touchSlop } from '@/theme/tokens';

import { FilterInsights } from './FilterInsights';
import { selectFilterState, useFilterStore } from '../filterStore';
import { useJobs } from '../hooks/useJobsData';
import {
  activeFilterCount,
  applyFilters,
  citiesOf,
  EXP_RANGE,
  JOB_TYPES,
  jobInsights,
  SALARY_RANGE,
  SORT_LABELS,
  type SortKey,
} from '../logic/filter';

const SORTS: SortKey[] = ['latest', 'salary', 'relevance'];
const CLOSE = 36;
const GROUP_TILE = 36;
/** Room the title and caption keep before a stepper on their row wraps under them (fits at 360 dp, wraps at 320 pt). */
const GROUP_HEADER_MIN = 100;
/** Font scale above which a group's stepper moves under its title. */
const LARGE_TEXT = 1.3;
const TUNE = { ios: 'slider.horizontal.3', android: 'tune', web: 'tune' } as const;
const SPARKLES = { ios: 'sparkles', android: 'auto_awesome', web: 'auto_awesome' } as const;
const PIN = { ios: 'mappin.and.ellipse', android: 'location_on', web: 'location_on' } as const;
const CLOCK = { ios: 'clock', android: 'schedule', web: 'schedule' } as const;
const BANKNOTE = { ios: 'banknote', android: 'payments', web: 'payments' } as const;
const BRIEFCASE = { ios: 'briefcase', android: 'work', web: 'work' } as const;
type GroupIcon =
  typeof TUNE | typeof SPARKLES | typeof PIN | typeof CLOCK | typeof BANKNOTE | typeof BRIEFCASE;

/**
 * Website FilterSidebar as a bottom sheet (D32): the `/filters` route is presented as a sheet over the Search tab
 * (Android/web: form sheet; iOS: page sheet, see filterSheetOptions.ios).
 * Insight tiles (Roles, Top LPA, Best fit), sort, location, experience, salary, job type, reset. Changes apply at once (the website has no apply button); the
 * primary button only closes the sheet and says how many roles match. testIDs: `filters.*`.
 */
export function FilterSheet() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const f = useFilterStore();
  const filterState = useFilterStore(useShallow(selectFilterState));
  const jobs = useJobs().data;
  const cities = useMemo(() => citiesOf(jobs ?? []), [jobs]);
  const insights = useMemo(() => jobInsights(jobs ?? []), [jobs]);
  const resultCount = useMemo(() => applyFilters(jobs ?? [], filterState).length, [jobs, filterState]);
  const active = activeFilterCount(f);
  const close = () => (router.canGoBack() ? router.back() : router.replace('/search'));

  return (
    <View testID="filters.sheet" style={styles.root}>
      {/* Website FilterSidebar header: navy-to-blue gradient, "REFINE SEARCH", the title and the glass insight tiles. */}
      <LinearGradient
        testID="filters.header"
        colors={gradients.filters.colors}
        locations={gradients.filters.locations}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.header}
      >
        <View style={styles.headerTop}>
          <View style={styles.flex}>
            <View style={styles.eyebrow}>
              <Icon name={TUNE} tintColor={colors.primaryForegroundMuted} size={14} />
              <AppText variant="caption" color="primaryForegroundMuted" style={styles.upper}>
                Refine search
              </AppText>
            </View>
            <AppText variant="heading" color="primaryForeground" style={styles.title}>
              Premium filters
            </AppText>
            {/* Review 2026-12-19: the count is a caption here, not a lone line above ~130 px of empty sheet. */}
            <AppText testID="filters.summary" variant="caption" color="primaryForegroundMuted">
              {active === 0 ? 'No filters applied' : `${active} applied`}
            </AppText>
          </View>
          <PressableScale
            testID="filters.close"
            accessibilityLabel="Close"
            onPress={close}
            pressScale={0.9}
            hitSlop={touchSlop(CLOSE)}
            style={styles.close}
          >
            <Icon
              name={{ ios: 'xmark', android: 'close', web: 'close' }}
              tintColor={colors.primaryForeground}
              size={18}
            />
          </PressableScale>
        </View>
        {/* The website panel's header tiles, over every loaded job (not the filtered list). */}
        <FilterInsights testID="filters.insights" tilePrefix="filters.insight" insights={insights} />
      </LinearGradient>

      {/* flex: 1 + the footer outside the scroll view: the list shrinks, the footer never leaves the sheet (R3 #14). */}
      <ScrollView
        testID="filters.scroll"
        style={styles.flex}
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled"
      >
        <Group id="sort" title="Sort by" meta="Control ranking" icon={SPARKLES} first>
          <View style={styles.wrap}>
            {SORTS.map((s) => (
              <Chip
                key={s}
                testID={`filters.sort.${s}`}
                label={SORT_LABELS[s]}
                selected={f.sort === s}
                onPress={() => f.setSort(s)}
              />
            ))}
          </View>
        </Group>

        <Group id="location" title="Location" meta={`${cities.length} cities available`} icon={PIN}>
          <View style={styles.wrap}>
            {cities.map((c) => (
              <Chip
                key={c}
                testID={`filters.city.${c}`}
                label={c}
                selected={f.cities.includes(c)}
                onPress={() => f.toggleCity(c)}
              />
            ))}
          </View>
        </Group>

        {/* Review 2026-12-19: the steppers sit on their title row (they left half the row empty under it). */}
        <Group
          id="exp"
          title="Experience"
          meta={`${f.minExp}+ years minimum`}
          icon={CLOCK}
          trailing={
            <Stepper
              testID="filters.exp"
              label="minimum experience"
              value={f.minExp}
              {...EXP_RANGE}
              display={f.minExp >= EXP_RANGE.max ? '15+ yrs' : `${f.minExp} yrs`}
              onChange={f.setMinExp}
            />
          }
        />

        <Group
          id="salary"
          title="Salary"
          icon={BANKNOTE}
          // At 0 the stepper says "Any": the caption names what it sets (a "₹0+ LPA minimum" would contradict it).
          meta={f.minSalary === 0 ? 'Minimum LPA' : `₹${f.minSalary}+ LPA minimum`}
          trailing={
            <Stepper
              testID="filters.salary"
              label="minimum salary"
              value={f.minSalary}
              {...SALARY_RANGE}
              display={f.minSalary === 0 ? 'Any' : `₹${f.minSalary}+ LPA`}
              onChange={f.setMinSalary}
            />
          }
        />

        <Group id="type" title="Job type" meta="Role structure" icon={BRIEFCASE}>
          <View style={styles.wrap}>
            {JOB_TYPES.map((t) => (
              <Chip
                key={t}
                testID={`filters.type.${t}`}
                label={t}
                selected={f.types.includes(t)}
                onPress={() => f.toggleType(t)}
              />
            ))}
          </View>
        </Group>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(spacing['3'], insets.bottom) }]}>
        <Button
          testID="filters.reset"
          label="Reset filters"
          variant="outline"
          size="md"
          fullWidth={false}
          onPress={f.resetFilters}
        />
        <View style={styles.flex}>
          <Button
            testID="filters.done"
            label={`Show ${resultCount} ${resultCount === 1 ? 'role' : 'roles'}`}
            size="md"
            haptic="light"
            onPress={close}
          />
        </View>
      </View>
    </View>
  );
}

/**
 * Website FilterGroup: a brand-soft icon tile, then the title as a small uppercase label and the 11-pt caption under
 * it; a hairline above every group but the first (client review 2026-12-12; was a 17/600 sentence-case heading).
 */
function Group({
  id,
  title,
  meta,
  icon,
  first = false,
  trailing,
  children,
}: {
  id: string;
  title: string;
  meta?: string;
  icon: GroupIcon;
  first?: boolean;
  /** Drawn on the title row, on the right (the steppers); wraps under the title when the row is too narrow. */
  trailing?: React.ReactNode;
  children?: React.ReactNode;
}) {
  // At large text the stepper gets its own row under the title: beside it, it squeezed "EXPERIENCE" into "EXP/ERIE/NCE"
  // (phone, 2026-12-20); a wider flex basis on the title did not make the row wrap on Android.
  const { fontScale } = useWindowDimensions();
  const trailingBelow = fontScale > LARGE_TEXT;
  return (
    <View testID={`filters.group.${id}`} style={[styles.group, !first && styles.groupRule]}>
      <View testID={`filters.group.${id}.top`} style={styles.groupTop}>
        <View testID={`filters.group.${id}.icon`} style={styles.groupTile}>
          <Icon name={icon} tintColor={colors.primary} size={16} />
        </View>
        <View testID={`filters.group.${id}.header`} style={styles.groupHeader}>
          <AppText
            testID={`filters.group.${id}.title`}
            variant="secondary"
            weight="semibold"
            accessibilityRole="header"
            style={styles.upper}
          >
            {title}
          </AppText>
          {meta ? (
            <AppText
              testID={`filters.group.${id}.meta`}
              variant="caption"
              weight="regular"
              color="mutedForeground"
            >
              {meta}
            </AppText>
          ) : null}
        </View>
        {trailingBelow ? null : trailing}
      </View>
      {trailingBelow && trailing ? <View testID={`filters.group.${id}.below`}>{trailing}</View> : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  flex: { flex: 1 },
  header: {
    gap: spacing['3'],
    paddingHorizontal: spacing['4'],
    paddingTop: spacing['4'],
    paddingBottom: spacing['3'],
    // A soft edge under the gradient so the chips do not scroll under a hard square cut.
    boxShadow: shadows.soft,
    zIndex: 1,
  },
  headerTop: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing['3'] },
  eyebrow: { flexDirection: 'row', alignItems: 'center', gap: spacing['2'] },
  upper: { textTransform: 'uppercase', letterSpacing: 0.6 },
  title: { marginTop: spacing['1'] },
  // Website: h-9 w-9 rounded-lg white/10 with a white/15 ring.
  close: {
    width: CLOSE,
    height: CLOSE,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    backgroundColor: glass.darkFill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: glass.darkBorder,
  },
  body: { paddingHorizontal: spacing['4'], paddingTop: spacing['1'], paddingBottom: spacing['6'] },
  group: { gap: spacing['3'], paddingTop: spacing['5'], marginTop: spacing['4'] },
  groupRule: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.separator },
  // Centred: a title without a caption (Salary at "Any") no longer floats at the top of the tile.
  // Wraps: at 320 pt and font scale 2 a stepper drops under the title instead of squeezing it.
  groupTop: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing['3'] },
  groupTile: {
    width: GROUP_TILE,
    height: GROUP_TILE,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.brandSoft,
  },
  groupHeader: { flexGrow: 1, flexShrink: 1, flexBasis: GROUP_HEADER_MIN, gap: spacing['0.5'] },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing['2'] },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing['3'],
    paddingHorizontal: spacing['4'],
    paddingTop: spacing['3'],
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.separator,
    backgroundColor: colors.surface,
  },
});
