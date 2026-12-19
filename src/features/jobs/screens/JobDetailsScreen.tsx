import { useLocalSearchParams, useRouter } from 'expo-router';
import type { SymbolViewProps } from 'expo-symbols';
import { type ReactNode } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { ERROR_MESSAGES, isApiError } from '@/api/errors';
import type { Job } from '@/api/schemas/jobs';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ErrorState } from '@/components/ui/ErrorState';
import { Icon } from '@/components/ui/Icon';
import { LogoTile } from '@/components/ui/LogoTile';
import { hospitalLine } from '@/lib/hospitalLine';
import { Pill } from '@/components/ui/Pill';
import { Screen } from '@/components/ui/Screen';
import { Skeleton } from '@/components/ui/Skeleton';
import { StickyActionBar } from '@/components/ui/StickyActionBar';
import { AppText } from '@/components/ui/Text';
import { useIsSignedIn } from '@/features/auth/sessionStore';
import { goToSignIn } from '@/features/auth/signInGate';
import { colors, fontSizes, radius, spacing } from '@/theme/tokens';

import { JobRow } from '../components/JobRow';
import { MatchRing } from '../components/MatchRing';
import { SaveButton } from '../components/SaveButton';
import { queryView } from '../hooks/queryView';
import { useJob, useSimilarJobs } from '../hooks/useJobsData';
import { useSavedIdSet, useToggleSave } from '../hooks/useSavedJobs';
import { applicantsLine, experienceStat, htmlToText, jobAgeDays, postedLabel } from '../logic/format';
import { salaryFitsActionBar } from '../logic/layout';
import { useOpenJob } from '../useOpenJob';

/** Website jobs.$jobId.tsx prints the raw numbers on the details page (cards use formatLPA). */
const salaryOf = (job: Job) => `₹${job.salaryMin}–${job.salaryMax} LPA`;

const ICONS = {
  seal: { ios: 'checkmark.seal.fill', android: 'verified', web: 'verified' },
  check: { ios: 'checkmark.circle', android: 'check_circle', web: 'check_circle' },
  location: { ios: 'mappin.and.ellipse', android: 'location_on', web: 'location_on' },
  briefcase: { ios: 'briefcase', android: 'work', web: 'work' },
  calendar: { ios: 'calendar', android: 'calendar_today', web: 'calendar_today' },
} as const;

/** Website `tracking-wider` (0.05em) on 12-pt labels, rounded to the D33 ~0.06em. */
const LABEL_TRACKING = 0.06 * fontSizes.sm.fontSize;

/**
 * Website jobs.$jobId.tsx on a phone, in its order and wording (D33, client issue #6 "too filled"): header card, tag
 * chips, one white card per section with a small uppercase label, the Compensation card (2x2 stat tiles) and Match
 * insights. Native header titled "Job details" (the role is in the header card, not repeated); Apply + Save in a sticky bar under the scroll view
 * (so it never covers the content).
 */
export function JobDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const query = useJob(id);
  const view = queryView(query);
  const job = query.data;

  const notFound = isApiError(query.error) && query.error.status === 404;

  return (
    // The bar pads the bottom inset itself; the native header takes the top.
    <Screen testID="job.screen" edges={['top']} padded={false}>
      <ScrollView testID="job.screen.scroll" contentContainerStyle={styles.content}>
        {view === 'loading' && <DetailsSkeleton />}

        {view === 'offline' && (
          <ErrorState
            testID="job.offline"
            title="You're offline"
            message={ERROR_MESSAGES.network}
            onRetry={() => void query.refetch()}
            retrying={query.isFetching}
          />
        )}

        {view === 'error' &&
          (notFound ? (
            <View testID="job.notfound" style={styles.center}>
              <AppText variant="heading" align="center">
                Job not found
              </AppText>
              <Button
                testID="job.notfound.browse"
                label="Browse opportunities"
                fullWidth={false}
                onPress={() => router.replace('/')}
              />
            </View>
          ) : (
            <ErrorState
              testID="job.error"
              message={isApiError(query.error) ? query.error.message : ERROR_MESSAGES.generic}
              onRetry={() => void query.refetch()}
              retrying={query.isFetching}
            />
          ))}

        {job && <Details job={job} />}
      </ScrollView>
      {job && <ActionBar job={job} />}
    </Screen>
  );
}

function Details({ job }: { job: Job }) {
  const savedIds = useSavedIdSet();
  const { toggle } = useToggleSave();
  const openJob = useOpenJob();
  const similar = useSimilarJobs(job);
  const applicants = applicantsLine(job.applicants);

  return (
    <>
      <View style={styles.cards}>
        <Card testID="job.header" style={styles.headerCard}>
          <View style={styles.headerRow}>
            <LogoTile testID="job.logo" name={job.hospital} uri={job.hospitalLogoUrl} size={48} />
            <View testID="job.header.text" style={styles.headerText}>
              {/* Website jobs.$jobId.tsx:100-103: the Verified badge sits beside the role, wrapping under it if needed. */}
              <View testID="job.titleRow" style={styles.titleRow}>
                <AppText variant="title">{job.role}</AppText>
                {job.hospitalVerified ? (
                  <Pill testID="job.verified" label="Verified Hospital" tone="brand" icon={ICONS.seal} />
                ) : null}
              </View>
              <AppText color="prose">{hospitalLine(job.hospital, job.specialty)}</AppText>
              {/* Website jobs.$jobId.tsx:108: the meta row is in the text column, right of the logo. */}
              <View style={styles.meta}>
                <Meta id="location" icon={ICONS.location} text={job.location} />
                <Meta id="type" icon={ICONS.briefcase} text={job.type} />
                <Meta
                  id="posted"
                  icon={ICONS.calendar}
                  text={`Posted ${postedLabel(jobAgeDays(job), { sentence: true })}`}
                />
              </View>
            </View>
          </View>
          {/* Review D35 (#13): the tags close the header card (a lone chip floated between the cards). */}
          {job.tags.length > 0 && (
            <View testID="job.tags" style={styles.pills}>
              {job.tags.map((t, i) => (
                <Chip key={t} testID={`job.tag.${i}`} label={t} />
              ))}
            </View>
          )}
        </Card>

        {job.description ? (
          <Section id="description" title="About the role">
            <AppText testID="job.description" style={styles.prose}>
              {htmlToText(job.description)}
            </AppText>
          </Section>
        ) : null}

        {job.responsibilities.length > 0 && (
          <Section id="responsibilities" title="Responsibilities">
            <CheckList items={job.responsibilities} />
          </Section>
        )}

        {job.requirements.length > 0 && (
          <Section id="requirements" title="Requirements">
            <CheckList items={job.requirements} />
          </Section>
        )}

        {job.perks.length > 0 && (
          <Section id="perks" title="Perks & benefits">
            <View style={styles.pills}>
              {job.perks.map((p, i) => (
                <Chip key={p} testID={`job.perk.${i}`} label={p} tone="surface" />
              ))}
            </View>
          </Section>
        )}

        {job.hospitalAbout ? (
          <Section id="hospital" title={`About ${job.hospital}`}>
            <AppText style={styles.prose}>{job.hospitalAbout}</AppText>
          </Section>
        ) : null}

        <Card testID="job.compensation" style={styles.sectionCard}>
          <SectionLabel>Compensation</SectionLabel>
          <AppText testID="job.salary" variant="title" accessibilityRole="text" tabular>
            {`₹${job.salaryMin}–${job.salaryMax}`}
            <AppText testID="job.salary.unit" variant="body" weight="medium" color="mutedForeground">
              {' LPA'}
            </AppText>
          </AppText>
          <View testID="job.stats" style={styles.stats}>
            <Stat id="experience" label="Experience" value={experienceStat(job)} />
            <Stat id="type" label="Job type" value={job.type || '—'} />
            <Stat id="location" label="Location" value={job.city || '—'} />
            <Stat id="posted" label="Posted" value={postedLabel(jobAgeDays(job))} />
          </View>
          <AppText variant="secondary" color="mutedForeground">
            Salary disclosed by hospital · Verified
          </AppText>
          {applicants ? (
            <AppText variant="secondary" color="mutedForeground">
              {applicants}
            </AppText>
          ) : null}
        </Card>

        <Card testID="job.match" style={styles.sectionCard}>
          <SectionLabel>Match insights</SectionLabel>
          {job.matchPercent ? (
            // D32 signature touch: the score as a 44-pt ring that fills on first view, beside the website sentence.
            <View style={styles.matchRow}>
              <MatchRing testID="job.match.ring" value={job.matchPercent} size={44} />
              <AppText style={styles.matchText}>
                {`Your profile matches ${job.matchPercent}% of this role's criteria.`}
              </AppText>
            </View>
          ) : (
            <AppText>Complete your profile for a personalized match.</AppText>
          )}
        </Card>
      </View>

      {similar.data && similar.data.length > 0 && (
        <View testID="job.similar" style={styles.similar}>
          <AppText variant="heading" style={styles.similarTitle}>
            Similar opportunities
          </AppText>
          {similar.data.map((j) => (
            <JobRow key={j.id} job={j} saved={savedIds.has(j.id)} onToggleSave={toggle} onOpen={openJob} />
          ))}
        </View>
      )}
    </>
  );
}

/** Apply Now + Save pinned at the bottom; the salary on the left when there is room for all three (D32). */
function ActionBar({ job }: { job: Job }) {
  const router = useRouter();
  const signedIn = useIsSignedIn();
  const savedIds = useSavedIdSet();
  const { toggle } = useToggleSave();
  const { width, fontScale } = useWindowDimensions();
  const closed = job.status === 'Closed';
  // At 320-375 pt, with large text or a closed job, two buttons already fill the bar: the salary stays in the
  // Compensation section.
  const roomForSalary = salaryFitsActionBar(width, fontScale, closed);

  return (
    <StickyActionBar
      testID="job.bar"
      leading={
        roomForSalary ? (
          <AppText variant="rowTitle" tabular numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
            {salaryOf(job)}
          </AppText>
        ) : undefined
      }
    >
      {/* Review D35 (#15): one action group: a square heart, then Apply Now across the rest. */}
      <View style={styles.barRow}>
        <SaveButton
          testID="job.savebutton"
          variant="square"
          saved={savedIds.has(job.id)}
          onPress={() => toggle(job)}
        />
        <View testID="job.apply.slot" style={styles.flex}>
          <Button
            testID="job.apply"
            label={closed ? 'Position closed' : 'Apply Now'}
            size="md"
            disabled={closed}
            haptic="medium"
            magnetic
            onPress={() =>
              signedIn
                ? router.push({ pathname: '/apply/[jobId]', params: { jobId: job.id } })
                : goToSignIn(`/apply/${job.id}`)
            }
          />
        </View>
      </View>
    </StickyActionBar>
  );
}

/** Website Section: a white card with a small uppercase muted label and the content 8 under it. */
function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <Card testID={`job.section.${id}`} style={styles.sectionCard}>
      <SectionLabel>{title}</SectionLabel>
      {children}
    </Card>
  );
}

/** Website "text-xs/sm font-semibold uppercase tracking-wider text-muted-foreground" (12/600, ~0.06em). */
function SectionLabel({ children }: { children: string }) {
  return (
    <AppText
      variant="secondary"
      weight="semibold"
      color="mutedForeground"
      accessibilityRole="header"
      // Spoken (and matched by Maestro) as words; some screen readers spell out all-caps text.
      accessibilityLabel={children}
      maxFontSizeMultiplier={1.5}
      style={styles.label}
    >
      {children}
    </AppText>
  );
}

function CheckList({ items }: { items: string[] }) {
  return (
    <View style={styles.list}>
      {items.map((item) => (
        <View key={item} style={styles.listItem}>
          <Icon name={ICONS.check} tintColor={colors.brand} size={16} style={styles.listIcon} />
          <AppText style={[styles.flex, styles.prose]}>{item}</AppText>
        </View>
      ))}
    </View>
  );
}

/** One meta item of the header: a 12-pt muted icon and 12-pt muted text (website MapPin / Briefcase / Calendar). */
function Meta({ id, icon, text }: { id: string; icon: SymbolViewProps['name']; text: string }) {
  // The icon grows with the text (up to the 2x cap of `secondary`), so it never looks lost beside large text.
  const { fontScale } = useWindowDimensions();
  const size = Math.round(12 * Math.min(Math.max(fontScale, 1), 2));
  return (
    <View testID={`job.meta.${id}`} style={styles.metaItem}>
      <Icon testID={`job.meta.${id}.icon`} name={icon} tintColor={colors.mutedForeground} size={size} />
      <AppText variant="secondary" color="mutedForeground" style={styles.shrink}>
        {text}
      </AppText>
    </View>
  );
}

/** Website tag (`surface` = perk): full-radius outlined pill, 12/500 muted text. Reads as text, not a control. */
function Chip({
  testID,
  label,
  tone = 'muted',
}: {
  testID: string;
  label: string;
  tone?: 'muted' | 'surface';
}) {
  return (
    <View
      testID={testID}
      accessibilityRole="text"
      accessibilityLabel={label}
      style={[styles.chip, tone === 'surface' ? styles.chipSurface : styles.chipMuted]}
    >
      <AppText
        variant="secondary"
        weight="medium"
        color={tone === 'surface' ? 'foreground' : 'mutedForeground'}
      >
        {label}
      </AppText>
    </View>
  );
}

/** One tile of the 2x2 stats grid (website Stat: surface-2 tile, 10-11 uppercase label over a 14/500 value). */
function Stat({ id, label, value }: { id: string; label: string; value: string }) {
  // Large text: one tile per row, so "EXPERIENCE" and "Full-time" never split mid-word (phone, 2026-12-20).
  const large = useWindowDimensions().fontScale > 1.3;
  return (
    <View testID={`job.stats.${id}`} style={[styles.stat, large && styles.statFull]}>
      <AppText variant="caption" color="mutedForeground" accessibilityLabel={label} style={styles.statLabel}>
        {label}
      </AppText>
      {/* Tabular figures only for numbers: they widen a hyphen ("Full - time"). */}
      <AppText weight="medium" tabular={/\d/.test(value)} numberOfLines={2}>
        {value}
      </AppText>
    </View>
  );
}

/** Shaped like the header card and the first section card. */
function DetailsSkeleton() {
  return (
    <View testID="job.loading" style={styles.cards}>
      <Card testID="job.loading.header" style={styles.headerCard}>
        <View style={styles.headerRow}>
          <Skeleton width={48} height={48} radius={radius.md} />
          <View style={styles.headerText}>
            <Skeleton width="70%" height={22} />
            <Skeleton width="40%" height={18} />
            <Skeleton width="80%" height={14} />
          </View>
        </View>
        <Skeleton width="60%" height={12} />
      </Card>
      <Card testID="job.loading.section" style={styles.sectionCard}>
        <Skeleton width="35%" height={12} />
        <Skeleton width="100%" height={14} />
        <Skeleton width="90%" height={14} />
        <Skeleton width="60%" height={14} />
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing['2'] },
  // D33: website job page on a phone. 16 side margin, 12 between cards; the similar list bleeds to the edges.
  content: { flexGrow: 1, gap: spacing['6'], paddingTop: spacing['3'], paddingBottom: spacing['6'] },
  cards: { gap: spacing['3'], paddingHorizontal: spacing['4'] },
  headerCard: { gap: spacing['3'] },
  headerRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing['3'] },
  headerText: { flex: 1, flexShrink: 1, gap: spacing['1'] },
  meta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: spacing['3'],
    rowGap: spacing['1'],
    paddingTop: spacing['1'],
  },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: spacing['1'], flexShrink: 1 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing['2'] },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: spacing['3'] },
  chip: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.full,
    paddingHorizontal: spacing['3'],
    paddingVertical: spacing['1'],
  },
  chipMuted: { backgroundColor: colors.surface },
  chipSurface: { backgroundColor: colors.surface2 },
  sectionCard: { gap: spacing['2'] },
  label: { textTransform: 'uppercase', letterSpacing: LABEL_TRACKING },
  // Website body copy: 14 with relaxed leading (22.75).
  prose: { lineHeight: 22, color: colors.prose },
  matchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing['3'] },
  matchText: { flex: 1 },
  center: { alignItems: 'center', gap: spacing['4'], padding: spacing['6'] },
  flex: { flex: 1, flexShrink: 1 },
  // In a content-sized row `flex: 1` collapses the text to zero width on Android; shrink only.
  shrink: { flexShrink: 1 },
  list: { gap: spacing['2'] },
  listItem: { flexDirection: 'row', gap: spacing['2'], alignItems: 'flex-start' },
  // Centres a 16-pt icon on the 22-pt first line.
  listIcon: { marginTop: 3 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing['2'], paddingVertical: spacing['1'] },
  statFull: { flexBasis: '100%' },
  stat: {
    flexGrow: 1,
    flexBasis: '40%',
    gap: spacing['0.5'],
    backgroundColor: colors.surface2,
    borderWidth: 1,
    borderColor: colors.separator,
    borderRadius: radius.sm,
    paddingHorizontal: spacing['3'],
    paddingVertical: spacing['2'],
  },
  statLabel: { textTransform: 'uppercase', letterSpacing: 0.06 * fontSizes.xs.fontSize },
  similar: { gap: 0 },
  similarTitle: { paddingHorizontal: spacing['4'], paddingBottom: spacing['2'] },
});
