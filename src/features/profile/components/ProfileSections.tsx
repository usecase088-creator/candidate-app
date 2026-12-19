import { Fragment, type ReactNode, useEffect } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  FadeInDown,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { Icon } from '@/components/ui/Icon';
import { ListRow } from '@/components/ui/ListRow';
import { Pill, type PillTone } from '@/components/ui/Pill';
import { PressableScale } from '@/components/ui/PressableScale';
import { Separator } from '@/components/ui/Separator';
import { AppText } from '@/components/ui/Text';
import { useOpenLink } from '@/features/jobs/components/listings/useOpenLink';
import { formatPeriod } from '@/features/cv/cvModel';
import { colors, radius, shadows, spacing } from '@/theme/tokens';

import { useCountUp } from '../hooks/useCountUp';
import type { ProfileStat, ProfileView, SectionKey } from '../logic/profileView';

/** The 32-pt pencil button reaches a 48-pt target through its slop. */
const EDIT_SLOP = { top: 8, bottom: 8, left: 8, right: 8 };
const EDIT_SIZE = 32;
const PENCIL = { ios: 'pencil', android: 'edit', web: 'edit' } as const;
const DOC = { ios: 'doc.text', android: 'description', web: 'description' } as const;
const icon = <I extends string, A extends string>(ios: I, android: A) =>
  ({ ios, android, web: android }) as const;
/** Website card-header icons (routes/profile.tsx Card icon=…), one per section. */
const SECTION_ICON = {
  about: icon('person', 'person'),
  experience: icon('briefcase', 'work'),
  education: icon('graduationcap', 'school'),
  procedures: icon('stethoscope', 'stethoscope'),
  certifications: icon('rosette', 'workspace_premium'),
  publications: icon('book', 'menu_book'),
  documents: icon('doc.text', 'description'),
  registration: icon('checkmark.shield', 'verified_user'),
  availability: icon('calendar', 'calendar_month'),
  clinicalSkills: icon('stethoscope', 'stethoscope'),
  technicalSkills: icon('wrench', 'build'),
  languages: icon('character.bubble', 'translate'),
} satisfies Record<SectionKey, unknown>;
/** Above this font scale two stat tiles fit across instead of three. */
const LARGE_FONT = 1.3;
const STAT_GAP = spacing['2'];
/** The strip's side padding. */
const STAT_EDGE = spacing['4'];
const STAT_ICON = {
  experience: icon('briefcase', 'work'),
  procedures: icon('stethoscope', 'stethoscope'),
  certifications: icon('rosette', 'workspace_premium'),
  expectedCtc: icon('indianrupeesign', 'currency_rupee'),
  currentCtc: icon('wallet.pass', 'account_balance_wallet'),
} as const;
const statIcon = (key: string) =>
  key in STAT_ICON ? STAT_ICON[key as keyof typeof STAT_ICON] : STAT_ICON.experience;
/** Order of the section cards, for the staggered entrance (at most 8 steps of 45 ms). */
const SECTION_ORDER: SectionKey[] = [
  'about',
  'experience',
  'education',
  'procedures',
  'certifications',
  'publications',
  'documents',
  'registration',
  'availability',
  'clinicalSkills',
  'technicalSkills',
  'languages',
];
const STAGGER_MS = 45;
const CHIP_TONE: PillTone = 'neutral';
const LINE_MS = 600;
/** Separator inset on document rows: padding 16 + icon 24 + gap 12. */
const DOC_INSET = spacing['4'] + 24 + spacing['3'];

/**
 * The stats (Experience, Procedures, Certifications, Expected CTC, Current CTC) as a sideways strip of compact tiles:
 * the icon beside the number, a short sentence-case label under it; numbers count up once on mount. Client review D35
 * (s50, "CERTIFI…" cut at the edge): exactly three whole tiles fit the width (two at a large font), the rest scroll in.
 */
export function ProfileStats({ stats }: { stats: ProfileStat[] }) {
  const { width: windowWidth, fontScale } = useWindowDimensions();
  const across = fontScale > LARGE_FONT ? 2 : 3;
  const width = Math.floor((windowWidth - STAT_EDGE * 2 - STAT_GAP * (across - 1)) / across);
  return (
    <ScrollView
      testID="profile.stats"
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.stats}
    >
      {stats.map((s) => (
        <View
          key={s.key}
          testID={`profile.stat.${s.key}`}
          accessible
          accessibilityLabel={`${s.label}: ${s.value}`}
          style={[styles.stat, { width }]}
        >
          <View style={styles.statTop}>
            <Icon
              testID={`profile.stat.${s.key}.icon`}
              name={statIcon(s.key)}
              size={14}
              tintColor={colors.brand}
            />
            <StatValue testID={`profile.stat.${s.key}.value`} value={s.value} />
          </View>
          <AppText testID={`profile.stat.${s.key}.label`} variant="caption" color="mutedForeground">
            {s.label}
          </AppText>
        </View>
      ))}
    </ScrollView>
  );
}

function StatValue({ testID, value }: { testID: string; value: string }) {
  const text = useCountUp(value);
  return (
    <AppText testID={testID} variant="rowTitle" weight="bold" tabular style={styles.statValue}>
      {text}
    </AppText>
  );
}

/**
 * Experience and education as a timeline: a 2-pt line on the left that draws in once (600 ms; Reduce Motion: drawn at
 * once) with a brand dot per entry.
 */
function Timeline({ testID, children }: { testID: string; children: ReactNode }) {
  const reduceMotion = useReducedMotion();
  const drawn = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => {
    drawn.set(reduceMotion ? 1 : withTiming(1, { duration: LINE_MS, easing: Easing.out(Easing.cubic) }));
  }, [reduceMotion, drawn]);
  const line = useAnimatedStyle(() => ({ transform: [{ scaleY: drawn.get() }] }));
  return (
    <View testID={testID} style={styles.timeline}>
      <Animated.View testID={`${testID}.line`} style={[styles.tlLine, line]} pointerEvents="none" />
      {children}
    </View>
  );
}

type Props = { view: ProfileView; onEdit: (section: SectionKey) => void };

/**
 * The website profile's content cards (routes/profile.tsx), in its order: main column, then the side column. Titles and
 * hide rules are the website's; each Edit opens the builder at that section's step.
 */
export function ProfileSections({ view, onEdit }: Props) {
  const d = view.draft;
  // Large text: one availability pair per row, so "Availability" never splits mid-word (phone, 2026-12-20).
  const largeText = useWindowDimensions().fontScale > 1.3;
  const openLink = useOpenLink();
  const id = (key: SectionKey) => `profile.section.${key}`;
  const section = (key: SectionKey, title: string, body: ReactNode) => (
    <Animated.View
      key={key}
      testID={id(key)}
      style={styles.section}
      entering={FadeInDown.duration(260).delay(Math.min(SECTION_ORDER.indexOf(key), 8) * STAGGER_MS)}
    >
      <View testID={`${id(key)}.card`} style={styles.card}>
        {/* Client review D35 (s51-s54): a light header (small icon, 13/600 title, pencil), no tinted band. */}
        <View testID={`${id(key)}.header`} style={styles.cardHeader}>
          <View testID={`${id(key)}.icon`} accessible={false}>
            <Icon name={SECTION_ICON[key]} size={16} tintColor={colors.mutedForeground} />
          </View>
          <AppText variant="label" weight="semibold" accessibilityRole="header" style={styles.flex}>
            {title}
          </AppText>
          <PressableScale
            testID={`${id(key)}.edit`}
            accessibilityRole="button"
            accessibilityLabel={`Edit ${title}`}
            pressScale={0.9}
            hitSlop={EDIT_SLOP}
            onPress={() => onEdit(key)}
            style={styles.edit}
          >
            <Icon testID={`${id(key)}.edit.icon`} name={PENCIL} size={16} tintColor={colors.brand} />
          </PressableScale>
        </View>
        {body}
      </View>
    </Animated.View>
  );
  const entries = <T,>(key: SectionKey, items: T[], render: (item: T, index: number) => ReactNode) =>
    items.map((item, i) => (
      <Fragment key={i}>
        {i > 0 ? <Separator /> : null}
        <View testID={`${id(key)}.${i}`} style={styles.entry}>
          {render(item, i)}
        </View>
      </Fragment>
    ));
  // Client review D35 (s54): one chip style everywhere.
  const chips = (key: SectionKey, values: string[], tone: PillTone = CHIP_TONE) => (
    <View style={styles.chips}>
      {values.map((v, i) => (
        <Pill key={`${i}.${v}`} testID={`${id(key)}.${i}`} label={v} tone={tone} />
      ))}
    </View>
  );
  const availabilityRows = [
    ['Availability / notice period', view.availability],
    ['Availability Status', d.availabilityStatus],
    ['Expected CTC', view.expectedCtc ?? ''],
    ['Current CTC', view.currentCtc ?? ''],
  ].filter(([, value]) => Boolean(value)) as [string, string][];
  const hasAvailability = availabilityRows.length > 0 || d.preferredLocations.length > 0;

  return (
    <View testID="profile.sections">
      {d.summary ? section('about', 'About', <AppText style={styles.pad}>{d.summary}</AppText>) : null}
      {d.experience.length > 0
        ? section(
            'experience',
            'Experience',
            <Timeline testID={`${id('experience')}.timeline`}>
              {d.experience.map((e, i) => (
                <View key={i} testID={`${id('experience')}.${i}`} style={styles.tlRow}>
                  <View testID={`${id('experience')}.${i}.dot`} style={styles.tlDot} accessible={false} />
                  <View style={styles.tlText}>
                    <AppText variant="rowTitle" numberOfLines={2}>
                      {e.role}
                    </AppText>
                    <AppText variant="caption" weight="regular" color="mutedForeground" tabular>
                      {formatPeriod(e.start, e.end, e.current)}
                    </AppText>
                    <AppText
                      testID={`${id('experience')}.${i}.hospital`}
                      variant="secondary"
                      weight="medium"
                      color="mutedForeground"
                      numberOfLines={2}
                    >
                      {`${e.hospital}${e.city ? ` · ${e.city}` : ''}`}
                    </AppText>
                    {e.summary ? (
                      <AppText variant="secondary" color="mutedForeground">
                        {e.summary}
                      </AppText>
                    ) : null}
                  </View>
                </View>
              ))}
            </Timeline>,
          )
        : null}
      {d.qualifications.length > 0
        ? section(
            'education',
            'Education',
            <Timeline testID={`${id('education')}.timeline`}>
              {d.qualifications.map((q, i) => (
                <View key={i} testID={`${id('education')}.${i}`} style={styles.tlRow}>
                  <View testID={`${id('education')}.${i}.dot`} style={styles.tlDot} accessible={false} />
                  <View style={styles.tlText}>
                    <AppText variant="rowTitle" numberOfLines={2}>
                      {q.degree}
                    </AppText>
                    <AppText variant="secondary" numberOfLines={2}>
                      {q.institution}
                    </AppText>
                    <AppText
                      testID={`${id('education')}.${i}.year`}
                      variant="secondary"
                      weight="medium"
                      color="mutedForeground"
                      tabular
                    >
                      {q.year}
                    </AppText>
                  </View>
                </View>
              ))}
            </Timeline>,
          )
        : null}
      {d.procedures.length > 0
        ? section(
            'procedures',
            'Procedures & volume',
            entries('procedures', d.procedures, (p) => (
              <View style={styles.pair}>
                <AppText style={styles.flex} numberOfLines={2}>
                  {p.name}
                </AppText>
                <AppText weight="semibold" tabular>
                  {String(p.count)}
                </AppText>
              </View>
            )),
          )
        : null}
      {d.certifications.length > 0
        ? section(
            'certifications',
            'Licenses & certifications',
            entries('certifications', d.certifications, (c) => (
              <View style={styles.pair}>
                <View style={styles.flex}>
                  <AppText variant="rowTitle" numberOfLines={2}>
                    {c.name}
                  </AppText>
                  <AppText variant="secondary" color="mutedForeground" numberOfLines={2}>
                    {c.issuer}
                  </AppText>
                </View>
                <AppText variant="secondary" color="mutedForeground" tabular>
                  {c.year}
                </AppText>
              </View>
            )),
          )
        : null}
      {d.publications.length > 0
        ? section(
            'publications',
            'Publications & research',
            entries('publications', d.publications, (pub) => <AppText variant="secondary">{pub}</AppText>),
          )
        : null}
      {view.documents.length > 0
        ? section(
            'documents',
            'Supporting Documents',
            view.documents.map((doc, i) => {
              const name = doc.name || `Document ${i + 1}`;
              return (
                <Fragment key={`${i}.${doc.url}`}>
                  {i > 0 ? <Separator inset={DOC_INSET} /> : null}
                  <ListRow
                    testID={`${id('documents')}.${i}`}
                    title={name}
                    titleNumberOfLines={1}
                    accessibilityLabel={`Open ${name}`}
                    leading={<Icon name={DOC} size={24} tintColor={colors.brand} />}
                    trailing={
                      <AppText variant="label" color="brand">
                        Open
                      </AppText>
                    }
                    onPress={() => openLink(doc.url)}
                  />
                </Fragment>
              );
            }),
          )
        : null}
      {d.registrationNumber || d.registrationCouncil
        ? section(
            'registration',
            'Professional registration',
            <View style={styles.pad}>
              {d.registrationCouncil ? <Field label="Council" value={d.registrationCouncil} /> : null}
              {d.registrationNumber ? <Field label="Reg. number" value={d.registrationNumber} /> : null}
            </View>,
          )
        : null}
      {hasAvailability
        ? section(
            'availability',
            'Availability',
            <View style={styles.pad}>
              {availabilityRows.length > 0 ? (
                <View testID={`${id('availability')}.grid`} style={styles.grid}>
                  {availabilityRows.map(([label, value], i) => (
                    <View key={label} testID={`${id('availability')}.field.${i}`} style={[styles.gridCell, largeText && styles.gridCellFull]}>
                      <Field label={label} value={value} />
                    </View>
                  ))}
                </View>
              ) : null}
              {d.preferredLocations.length > 0 ? (
                <View style={styles.field}>
                  <AppText variant="caption" color="mutedForeground">
                    Preferred Locations
                  </AppText>
                  <View style={styles.chipsInline}>
                    {d.preferredLocations.map((v, i) => (
                      <Pill
                        key={`${i}.${v}`}
                        testID={`${id('availability')}.location.${i}`}
                        label={v}
                        tone={CHIP_TONE}
                      />
                    ))}
                  </View>
                </View>
              ) : null}
            </View>,
          )
        : null}
      {d.clinicalSkills.length > 0
        ? section('clinicalSkills', 'Clinical skills', chips('clinicalSkills', d.clinicalSkills))
        : null}
      {d.technicalSkills.length > 0
        ? section('technicalSkills', 'Technical skills', chips('technicalSkills', d.technicalSkills))
        : null}
      {d.languages.length > 0 ? section('languages', 'Languages', chips('languages', d.languages)) : null}
    </View>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.field}>
      <AppText variant="caption" color="mutedForeground">
        {label}
      </AppText>
      <AppText tabular>{value}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  stats: { gap: STAT_GAP, paddingHorizontal: STAT_EDGE, paddingVertical: spacing['1'] },
  // D33: the website card everywhere (white, radius 16, faint edge, card shadow). Height follows the text.
  stat: {
    gap: spacing['0.5'],
    paddingHorizontal: spacing['2'] + spacing['0.5'],
    paddingVertical: spacing['2'] + spacing['0.5'],
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.cardEdge,
    backgroundColor: colors.surface,
    boxShadow: shadows.card,
  },
  statTop: { flexDirection: 'row', alignItems: 'center', gap: spacing['1'] + spacing['0.5'] },
  statValue: { flexShrink: 1 },
  timeline: { paddingVertical: spacing['1'] },
  // The line runs through the dots' centres (row padding 12 + dot 10 / 2 - line 2 / 2 = 16).
  tlLine: {
    position: 'absolute',
    left: spacing['3'] + 4,
    top: spacing['4'] + 6,
    bottom: spacing['4'] + 6,
    width: 2,
    borderRadius: 1,
    backgroundColor: colors.brandSoft,
    transformOrigin: 'top',
  },
  tlRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing['3'],
    paddingHorizontal: spacing['3'],
    paddingVertical: spacing['2'] + spacing['0.5'],
  },
  tlDot: {
    width: 10,
    height: 10,
    marginTop: 5,
    borderRadius: radius.full,
    backgroundColor: colors.brand,
    boxShadow: `0 0 0 3px ${colors.brandSoft}`,
  },
  tlText: { flex: 1, gap: spacing['0.5'] },
  section: { marginTop: spacing['2'] + spacing['0.5'] },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing['2'],
    paddingLeft: spacing['3'],
    paddingRight: spacing['1'],
    paddingTop: spacing['1'],
  },
  edit: { width: EDIT_SIZE, height: EDIT_SIZE, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: spacing['3'] },
  gridCell: { width: '50%', paddingRight: spacing['2'] },
  gridCellFull: { width: '100%', paddingRight: 0 },
  card: {
    marginHorizontal: spacing['4'],
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.cardEdge,
    boxShadow: shadows.card,
    overflow: 'hidden',
  },
  pad: {
    paddingHorizontal: spacing['3'],
    paddingBottom: spacing['3'],
    paddingTop: spacing['1'],
    gap: spacing['3'],
  },
  entry: {
    gap: spacing['0.5'],
    paddingHorizontal: spacing['3'],
    paddingVertical: spacing['2'] + spacing['0.5'],
  },
  pair: { flexDirection: 'row', alignItems: 'center', gap: spacing['3'] },
  field: { gap: spacing['0.5'] },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing['2'],
    paddingHorizontal: spacing['3'],
    paddingBottom: spacing['3'],
    paddingTop: spacing['1'],
  },
  chipsInline: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing['2'], paddingTop: spacing['1'] },
});
