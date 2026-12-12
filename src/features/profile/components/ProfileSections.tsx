import { Fragment, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { Icon } from '@/components/ui/Icon';
import { ListRow } from '@/components/ui/ListRow';
import { Pill, type PillTone } from '@/components/ui/Pill';
import { PressableScale } from '@/components/ui/PressableScale';
import { Separator } from '@/components/ui/Separator';
import { AppText } from '@/components/ui/Text';
import { useOpenLink } from '@/features/jobs/components/listings/useOpenLink';
import { colors, radius, shadows, spacing } from '@/theme/tokens';

import type { ProfileStat, ProfileView, SectionKey } from '../logic/profileView';

/** The 11-pt "Edit" reaches a 44-pt target through its slop. */
const EDIT_SLOP = { top: 14, bottom: 14, left: 12, right: 12 };
const DOC = { ios: 'doc.text', android: 'description', web: 'description' } as const;
const icon = <I extends string, A extends string>(ios: I, android: A) => ({ ios, android, web: android }) as const;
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
/** Website .ph-card-hd-icon: a 30-px tinted square with a 13-px icon. */
const HEADER_TILE = 30;
/** Above this font scale the stat tiles go one per row. */
const LARGE_FONT = 1.3;
const BRIEFCASE = icon('briefcase', 'work');
const CAP = icon('graduationcap', 'school');
/** Separator inset on document rows: padding 16 + icon 24 + gap 12. */
const DOC_INSET = spacing['4'] + 24 + spacing['3'];

/**
 * Website stats strip (Experience, Procedures, Certifications, Expected CTC, Current CTC). Client review 2026-12-12: a
 * two-column grid as the website's phone layout (.ph-stats, max-width 500), so no tile is cut at the screen edge.
 */
export function ProfileStats({ stats }: { stats: ProfileStat[] }) {
  // Round 3 review: at a large font a half-width tile broke "CERTIFICATIONS" mid-word; one per row, no tracking.
  const { fontScale } = useWindowDimensions();
  const single = fontScale > LARGE_FONT;
  return (
    <View testID="profile.stats" style={styles.stats}>
      {stats.map((s) => (
        <View
          key={s.key}
          testID={`profile.stat.${s.key}`}
          accessible
          accessibilityLabel={`${s.label}: ${s.value}`}
          style={[styles.stat, single && styles.statSingle]}
        >
          <AppText
            testID={`profile.stat.${s.key}.label`}
            variant="caption"
            color="mutedForeground"
            style={[styles.eyebrow, single && styles.eyebrowPlain]}
          >
            {s.label}
          </AppText>
          <AppText variant="rowTitle" tabular>
            {s.value}
          </AppText>
        </View>
      ))}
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
  const openLink = useOpenLink();
  const id = (key: SectionKey) => `profile.section.${key}`;
  const section = (key: SectionKey, title: string, body: ReactNode) => (
    <View key={key} testID={id(key)} style={styles.section}>
      <View testID={`${id(key)}.card`} style={styles.card}>
        {/* Website .ph-card-hd: 13/600 title and a small 11-pt Edit inside the card, on a tinted strip. */}
        <View testID={`${id(key)}.header`} style={styles.cardHeader}>
          <View testID={`${id(key)}.icon`} style={styles.headerIcon} accessible={false}>
            <Icon name={SECTION_ICON[key]} size={14} tintColor={colors.brand} />
          </View>
          <AppText variant="label" weight="semibold" accessibilityRole="header" style={styles.flex}>
            {title}
          </AppText>
          <PressableScale
            testID={`${id(key)}.edit`}
            accessibilityRole="button"
            accessibilityLabel={`Edit ${title}`}
            pressScale={1}
            hitSlop={EDIT_SLOP}
            onPress={() => onEdit(key)}
          >
            <AppText variant="caption" color="brand">
              Edit
            </AppText>
          </PressableScale>
        </View>
        {body}
      </View>
    </View>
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
  const chips = (key: SectionKey, values: string[], tone: PillTone) => (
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
            entries('experience', d.experience, (e, i) => (
              // Website .ph-tl-item: a 28-px tile with a briefcase, then role, dates, hospital in the profile blue.
              <View style={styles.tlItem}>
                <View testID={`${id('experience')}.${i}.icon`} style={styles.tlDot} accessible={false}>
                  <Icon name={BRIEFCASE} size={12} tintColor={colors.profileAccent} />
                </View>
                <View style={styles.tlText}>
                  <AppText variant="rowTitle" numberOfLines={2}>
                    {e.role}
                  </AppText>
                  <AppText variant="caption" weight="regular" color="mutedForeground" tabular>
                    {`${e.start} — ${e.current ? 'Present' : e.end}`}
                  </AppText>
                  <AppText
                    testID={`${id('experience')}.${i}.hospital`}
                    variant="secondary"
                    weight="medium"
                    color="profileAccent"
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
            )),
          )
        : null}
      {d.qualifications.length > 0
        ? section(
            'education',
            'Education',
            entries('education', d.qualifications, (q, i) => (
              // Website .ph-edu: a 36-px tile with a graduation cap; the year in the profile blue.
              <View style={styles.tlItem}>
                <View testID={`${id('education')}.${i}.icon`} style={styles.eduIcon} accessible={false}>
                  <Icon name={CAP} size={14} tintColor={colors.profileAccent} />
                </View>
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
                    color="profileAccent"
                    tabular
                  >
                    {q.year}
                  </AppText>
                </View>
              </View>
            )),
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
              {availabilityRows.map(([label, value]) => (
                <Field key={label} label={label} value={value} />
              ))}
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
                        tone="brand"
                      />
                    ))}
                  </View>
                </View>
              ) : null}
            </View>,
          )
        : null}
      {d.clinicalSkills.length > 0
        ? section('clinicalSkills', 'Clinical skills', chips('clinicalSkills', d.clinicalSkills, 'brand'))
        : null}
      {d.technicalSkills.length > 0
        ? section(
            'technicalSkills',
            'Technical skills',
            chips('technicalSkills', d.technicalSkills, 'neutral'),
          )
        : null}
      {d.languages.length > 0
        ? section('languages', 'Languages', chips('languages', d.languages, 'neutral'))
        : null}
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
  stats: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: spacing['3'],
    paddingHorizontal: spacing['4'],
  },
  // D33: the website card everywhere (white, radius 16, faint edge, card shadow).
  // Two per row, always half width: an odd last tile stays in the left column (website grid). Text wraps, never cut.
  stat: {
    width: '48%',
    gap: spacing['1'],
    paddingHorizontal: spacing['3'],
    paddingVertical: spacing['3'],
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.cardEdge,
    backgroundColor: colors.surface,
    boxShadow: shadows.card,
  },
  statSingle: { width: '100%' },
  // Website stat labels: small uppercase eyebrow, tracked ~0.06em.
  eyebrow: { textTransform: 'uppercase', letterSpacing: 0.6 },
  eyebrowPlain: { letterSpacing: 0 },
  tlItem: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing['3'] },
  tlText: { flex: 1, gap: spacing['0.5'] },
  tlDot: {
    width: 28,
    height: 28,
    marginTop: 2,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.profileAccentEdge,
    backgroundColor: colors.profileAccentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eduIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.profileAccentEdge,
    backgroundColor: colors.profileAccentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: { marginTop: spacing['4'] },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing['2'] + spacing['0.5'],
    paddingHorizontal: spacing['4'],
    paddingVertical: spacing['3'],
    backgroundColor: colors.surface2,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.cardEdge,
  },
  headerIcon: {
    width: HEADER_TILE,
    height: HEADER_TILE,
    borderRadius: radius.sm,
    backgroundColor: colors.brandSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    marginHorizontal: spacing['4'],
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.cardEdge,
    boxShadow: shadows.card,
    overflow: 'hidden',
  },
  pad: { padding: spacing['4'], gap: spacing['3'] },
  entry: { gap: spacing['0.5'], paddingHorizontal: spacing['4'], paddingVertical: spacing['3'] },
  pair: { flexDirection: 'row', alignItems: 'center', gap: spacing['3'] },
  field: { gap: spacing['0.5'] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing['2'], padding: spacing['4'] },
  chipsInline: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing['2'], paddingTop: spacing['1'] },
});
