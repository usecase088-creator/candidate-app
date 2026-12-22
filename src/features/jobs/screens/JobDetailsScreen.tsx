import { useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import type { SymbolViewProps } from 'expo-symbols';
import { type ComponentRef, type ReactNode, useRef, useState } from 'react';
import {
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';

import { ERROR_MESSAGES, isApiError } from '@/api/errors';
import type { Job } from '@/api/schemas/jobs';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ErrorState } from '@/components/ui/ErrorState';
import { Icon } from '@/components/ui/Icon';
import { LogoTile } from '@/components/ui/LogoTile';
import { hospitalLine } from '@/lib/hospitalLine';
import { SITE } from '@/lib/site';
import { Pill } from '@/components/ui/Pill';
import { PressableScale } from '@/components/ui/PressableScale';
import { RefreshStrip, useBrandRefresh } from '@/components/ui/RefreshStrip';
import { Screen } from '@/components/ui/Screen';
import { Skeleton } from '@/components/ui/Skeleton';
import { StickyActionBar } from '@/components/ui/StickyActionBar';
import { AppText } from '@/components/ui/Text';
import { useIsSignedIn } from '@/features/auth/sessionStore';
import { goToSignIn } from '@/features/auth/signInGate';
import { colors, radius, spacing } from '@/theme/tokens';

import { JobRow } from '../components/JobRow';
import { MatchRing } from '../components/MatchRing';
import { SaveButton } from '../components/SaveButton';
import { queryView } from '../hooks/queryView';
import { JOBS_KEY, MATCH_PROFILE_KEY } from '../hooks/queryKeys';
import { useJob, useMatchProfile, useSimilarJobs } from '../hooks/useJobsData';
import { useAppliedId } from '../hooks/useAppliedJobs';
import { useSavedIdSet, useToggleSave } from '../hooks/useSavedJobs';
import { applicantsText } from '../logic/applicants';
import { experienceStat, htmlToText, jobAgeDays, postedLabel } from '../logic/format';
import { matchBreakdown, type MatchBreakdown } from '../logic/match';
import { useOpenJob } from '../useOpenJob';

/** Website jobs.$jobId.tsx prints the raw numbers on the details page (cards use formatLPA). */

const ICONS = {
  seal: { ios: 'checkmark.seal.fill', android: 'verified', web: 'verified' },
  check: { ios: 'checkmark.circle', android: 'check_circle', web: 'check_circle' },
  location: { ios: 'mappin.and.ellipse', android: 'location_on', web: 'location_on' },
  briefcase: { ios: 'briefcase', android: 'work', web: 'work' },
  calendar: { ios: 'calendar', android: 'calendar_today', web: 'calendar_today' },
  shift: { ios: 'clock', android: 'schedule', web: 'schedule' },
  subSpecialty: { ios: 'cross.case', android: 'medical_services', web: 'medical_services' },
  share: { ios: 'square.and.arrow.up', android: 'share', web: 'share' },
  yes: { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' },
  no: { ios: 'xmark.circle', android: 'cancel', web: 'cancel' },
} as const;

/** The website's public job page (candidates routes/jobs.$jobId.tsx): what "Share job" sends. */
const WEBSITE_JOB_URL = `${SITE}/jobs/`;
/** The pushed screen's short title (pushedScreens.ts) until the role scrolls into the top bar. */
const SHORT_TITLE = 'Job details';
/** Height of the quick tabs strip; a tab scrolls its section to just under it. */
const TABS_HEIGHT = 44;

type TabId = 'overview' | 'salary' | 'hospital' | 'match';
const TAB_LABEL: Record<TabId, string> = {
  overview: 'Overview',
  salary: 'Salary',
  hospital: 'Hospital',
  match: 'Match',
};
/** Where each section starts, in the scroll content (from onLayout). */
type Anchors = Partial<Record<TabId, number>>;

/**
 * Website jobs.$jobId.tsx on a phone, cleaned up for the app (D36 item 11, client approved): header card with every
 * fact once (location, type, posted, shift, sub-speciality), then one white card per section with a plain heading,
 * Compensation (salary and experience only) and Match insights with why the score is what it is (item 15). Past the
 * header card the role moves into the top bar and quick tabs (Overview · Salary · Hospital · Match) appear. Share in
 * the top bar (item 24). Apply + Save in a sticky bar under the scroll view (so it never covers the content).
 */
export function JobDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const query = useJob(id);
  const view = queryView(query);
  const job = query.data;
  const queryClient = useQueryClient();
  // Client review 2026-12-21 (reload animation): pull to refresh here too. The job, its similar jobs and the match
  // profile are all under these keys; only the ones on screen refetch.
  const { refreshControl, pulled } = useBrandRefresh(query.isRefetching, () => {
    void queryClient.invalidateQueries({ queryKey: JOBS_KEY });
    void queryClient.invalidateQueries({ queryKey: MATCH_PROFILE_KEY });
  });
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const [headerBottom, setHeaderBottom] = useState(0);
  const [cardsTop, setCardsTop] = useState(0);
  const [anchors, setAnchors] = useState<Anchors>({});
  const [past, setPast] = useState(false);
  const [active, setActive] = useState<TabId>('overview');

  const notFound = isApiError(query.error) && query.error.status === 404;
  const tabs = (Object.keys(TAB_LABEL) as TabId[]).filter(
    (t) => anchors[t] !== undefined || defaultTab(t, job),
  );

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = e.nativeEvent.contentOffset.y;
    setPast(headerBottom > 0 && y > cardsTop + headerBottom);
    // Review 2026-12-20: the section in view is the passed one that starts lowest, whatever the tab order.
    let current: TabId | undefined;
    for (const t of tabs) {
      const top = anchors[t];
      if (top === undefined || top + cardsTop - TABS_HEIGHT > y + 1) continue;
      if (current === undefined || top > (anchors[current] ?? -Infinity)) current = t;
    }
    if (current) setActive(current);
  };

  const anchor = (tab: TabId) => (e: LayoutChangeEvent) => {
    const y = e.nativeEvent.layout.y;
    setAnchors((a) => (a[tab] === y ? a : { ...a, [tab]: y }));
  };

  const goTo = (tab: TabId) => {
    setActive(tab);
    const y = anchors[tab];
    if (y !== undefined)
      scrollRef.current?.scrollTo({ y: Math.max(0, cardsTop + y - TABS_HEIGHT), animated: true });
  };

  const share = (j: NonNullable<typeof job>) =>
    void Share.share({
      message: `${j.role} at ${j.hospital}\n${WEBSITE_JOB_URL}${j.id}`,
      title: j.role,
    }).catch(() => undefined);

  return (
    // The bar pads the bottom inset itself; the native header takes the top.
    <Screen testID="job.screen" edges={['top']} padded={false}>
      <Stack.Screen
        options={{
          title: past && job ? job.role : SHORT_TITLE,
          headerRight: job
            ? () => (
                <PressableScale
                  testID="job.share"
                  accessibilityRole="button"
                  accessibilityLabel="Share job"
                  pressScale={0.9}
                  hitSlop={8}
                  onPress={() => share(job)}
                  style={styles.headerButton}
                >
                  <Icon name={ICONS.share} size={22} tintColor={colors.brand} />
                </PressableScale>
              )
            : undefined,
        }}
      />
      <ScrollView
        ref={scrollRef}
        testID="job.screen.scroll"
        contentContainerStyle={styles.content}
        onScroll={onScroll}
        scrollEventThrottle={32}
        refreshControl={refreshControl}
      >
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

        {job && (
          <Details
            job={job}
            onCardsLayout={(e) => setCardsTop(e.nativeEvent.layout.y)}
            onHeaderLayout={(e) => setHeaderBottom(e.nativeEvent.layout.y + e.nativeEvent.layout.height)}
            anchor={anchor}
          />
        )}
      </ScrollView>
      <RefreshStrip testID="job.refreshStrip" visible={query.isRefetching && !pulled} />
      {job && past ? (
        <View testID="job.tabs" accessibilityRole="tablist" style={styles.tabs}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.tabsRow}
          >
            {tabs.map((t) => (
              <Pressable
                key={t}
                testID={`job.tab.${t}`}
                accessibilityRole="tab"
                accessibilityLabel={TAB_LABEL[t]}
                accessibilityState={{ selected: active === t }}
                onPress={() => goTo(t)}
                style={[styles.tab, active === t && styles.tabActive]}
              >
                <AppText
                  variant="label"
                  weight="semibold"
                  color={active === t ? 'brand' : 'mutedForeground'}
                  numberOfLines={1}
                >
                  {TAB_LABEL[t]}
                </AppText>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      ) : null}
      {job && <ActionBar job={job} />}
    </Screen>
  );
}

/** Which tabs exist before their section has been laid out (so the strip does not grow while it settles). */
function defaultTab(tab: TabId, job: Job | undefined): boolean {
  if (!job) return false;
  if (tab === 'overview') return hasOverview(job);
  if (tab === 'hospital') return Boolean(job.hospitalAbout);
  return true;
}

const hasOverview = (job: Job) =>
  Boolean(job.description) ||
  job.responsibilities.length > 0 ||
  job.requirements.length > 0 ||
  job.perks.length > 0;

function Details({
  job,
  onCardsLayout,
  onHeaderLayout,
  anchor,
}: {
  job: Job;
  onCardsLayout: (e: LayoutChangeEvent) => void;
  onHeaderLayout: (e: LayoutChangeEvent) => void;
  anchor: (tab: TabId) => (e: LayoutChangeEvent) => void;
}) {
  const savedIds = useSavedIdSet();
  const { toggle } = useToggleSave();
  const openJob = useOpenJob();
  const similar = useSimilarJobs(job);
  const { data: profile } = useMatchProfile();
  // Same words as on the job cards (review 2026-12-20: the job page had an emoji the cards did not).
  const applicants = applicantsText(job.applicants);
  const signedIn = useIsSignedIn();
  const experience = experienceStat(job);
  const why = job.matchPercent ? matchBreakdown(job, profile) : null;

  return (
    <>
      <View style={styles.cards} onLayout={onCardsLayout}>
        <Card testID="job.header" style={styles.headerCard} onLayout={onHeaderLayout}>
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
                {/* D36 item 20: only when the hospital filled them in. */}
                {job.shift ? <Meta id="shift" icon={ICONS.shift} text={job.shift} /> : null}
                {job.subSpecialty ? (
                  <Meta id="subSpecialty" icon={ICONS.subSpecialty} text={job.subSpecialty} />
                ) : null}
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

        {/* The Overview tab scrolls to the first overview card. */}
        {hasOverview(job) ? <View onLayout={anchor('overview')} /> : null}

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

        {/* D36 item 11: job type, location and posted are in the header; the website repeats them here in tiles. */}
        <Card testID="job.compensation" style={styles.sectionCard} onLayout={anchor('salary')}>
          {/* Review 2026-12-20: named like its quick tab ("Salary"); the website calls it "Compensation". */}
          <SectionLabel>Salary</SectionLabel>
          <AppText testID="job.salary" variant="title" accessibilityRole="text" tabular>
            {`₹${job.salaryMin}–${job.salaryMax}`}
            <AppText testID="job.salary.unit" variant="body" weight="medium" color="mutedForeground">
              {' LPA'}
            </AppText>
          </AppText>
          {experience !== '—' ? (
            <AppText testID="job.experience" weight="medium" tabular={/\d/.test(experience)}>
              {`Experience: ${experience}`}
            </AppText>
          ) : null}
          <AppText variant="secondary" color="mutedForeground">
            Salary disclosed by hospital · Verified
          </AppText>
          {applicants ? (
            <AppText variant="secondary" color="mutedForeground">
              {applicants}
            </AppText>
          ) : null}
        </Card>

        {job.hospitalAbout ? (
          <Section id="hospital" title={`About ${job.hospital}`} onLayout={anchor('hospital')}>
            <AppText style={styles.prose}>{job.hospitalAbout}</AppText>
          </Section>
        ) : null}

        <Card testID="job.match" style={styles.sectionCard} onLayout={anchor('match')}>
          <SectionLabel>Match insights</SectionLabel>
          {job.matchPercent ? (
            // D32 signature touch: the score as a 44-pt ring that fills on first view, beside the website sentence.
            <>
              <View style={styles.matchRow}>
                <MatchRing testID="job.match.ring" value={job.matchPercent} size={44} />
                <AppText style={styles.matchText}>
                  {`Your profile matches ${job.matchPercent}% of this role's criteria.`}
                </AppText>
              </View>
              {why ? <WhyMatch why={why} /> : null}
            </>
          ) : (
            // A guest has no profile to complete yet (review 2026-12-20).
            <AppText>
              {signedIn
                ? 'Complete your profile for a personalized match.'
                : 'Sign in to see how well you match.'}
            </AppText>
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
  const applied = useAppliedId(job.id);
  const closed = job.status === 'Closed';

  // Review 2026-12-20: the salary sits in its own section, once; the bar holds the actions only.
  return (
    <StickyActionBar testID="job.bar">
      {/* Review D35 (#15): one action group: a square heart, then Apply Now across the rest. */}
      <View style={styles.barRow}>
        <SaveButton
          testID="job.savebutton"
          variant="square"
          saved={savedIds.has(job.id)}
          onPress={() => toggle(job)}
        />
        <View testID="job.apply.slot" style={styles.flex}>
          {applied ? (
            // Already applied: point at the application instead of a second Apply (review 2026-12-20).
            <Button
              testID="job.applied"
              label="Applied · View application"
              accessibilityLabel="Applied. View application"
              size="md"
              variant="secondary"
              onPress={() => router.push({ pathname: '/application/[id]', params: { id: applied } })}
            />
          ) : (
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
          )}
        </View>
      </View>
    </StickyActionBar>
  );
}

/** A white card with a plain heading and the content 8 under it. */
function Section({
  id,
  title,
  children,
  onLayout,
}: {
  id: string;
  title: string;
  children: ReactNode;
  onLayout?: (e: LayoutChangeEvent) => void;
}) {
  return (
    <Card testID={`job.section.${id}`} style={styles.sectionCard} onLayout={onLayout}>
      <SectionLabel>{title}</SectionLabel>
      {children}
    </Card>
  );
}

/** D36 item 11: a plain 16/600 heading (was the website's 12-pt uppercase muted label). */
function SectionLabel({ children }: { children: string }) {
  return (
    <AppText variant="rowTitle" accessibilityRole="header">
      {children}
    </AppText>
  );
}

const WHY: { key: keyof MatchBreakdown; label: string; plural?: boolean }[] = [
  { key: 'role', label: 'Role' },
  { key: 'experience', label: 'Experience' },
  { key: 'city', label: 'City' },
  { key: 'skills', label: 'Skills', plural: true },
];

/** D36 item 15: Role ✓ · Experience ✓ · City ✓ · Skills, from the same rules as the score. */
function WhyMatch({ why }: { why: MatchBreakdown }) {
  return (
    <View testID="job.match.why" style={styles.why}>
      {WHY.map(({ key, label, plural }) => {
        const met = why[key];
        const verb = plural ? (met ? 'match' : 'do not match') : met ? 'matches' : 'does not match';
        return (
          <View
            key={key}
            testID={`job.match.why.${key}`}
            accessible
            accessibilityLabel={`${label} ${verb}`}
            style={styles.whyItem}
          >
            <Icon
              name={met ? ICONS.yes : ICONS.no}
              size={16}
              tintColor={met ? colors.successText : colors.mutedForeground}
            />
            <AppText variant="secondary" weight="medium" color={met ? 'foreground' : 'mutedForeground'}>
              {label}
            </AppText>
          </View>
        );
      })}
    </View>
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
  why: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing['4'], rowGap: spacing['2'] },
  whyItem: { flexDirection: 'row', alignItems: 'center', gap: spacing['1'] },
  headerButton: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  tabs: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: TABS_HEIGHT,
    backgroundColor: colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.separator,
  },
  tabsRow: { paddingHorizontal: spacing['4'], gap: spacing['4'], alignItems: 'stretch' },
  tab: {
    justifyContent: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
    paddingHorizontal: spacing['1'],
  },
  tabActive: { borderBottomColor: colors.brand },
  similar: { gap: 0 },
  similarTitle: { paddingHorizontal: spacing['4'], paddingBottom: spacing['2'] },
});
