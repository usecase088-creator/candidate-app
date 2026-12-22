// One application with its answer card (website: the row and CandidateActionCard in routes/applications.tsx). It lives on
// its own screen because forms and file pickers inside a recycled list would lose what was typed (D27).
// D32: native header titled "Application" (the role is the hero title, said once), identity block, then the panel that
// needs the candidate, then the vertical timeline, then "View job" as a row. D33: header, progress and View job are
// website cards (radius 16, faint edge, card shadow) 12 apart.
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { ERROR_MESSAGES, isApiError } from '@/api/errors';
import type { Application } from '@/api/schemas/applications';
import { Button } from '@/components/ui/Button';
import { ErrorState } from '@/components/ui/ErrorState';
import { Icon } from '@/components/ui/Icon';
import { ListRow } from '@/components/ui/ListRow';
import { LogoTile } from '@/components/ui/LogoTile';
import { RefreshStrip, useBrandRefresh } from '@/components/ui/RefreshStrip';
import { Screen } from '@/components/ui/Screen';
import { Skeleton } from '@/components/ui/Skeleton';
import { AppText } from '@/components/ui/Text';
import { queryView } from '@/features/jobs/hooks/queryView';
import { colors, radius, shadows, spacing } from '@/theme/tokens';

import { StatusPill } from '../components/StatusPill';
import { VerticalTimeline } from '../components/VerticalTimeline';
import { ActionCard } from '../components/actions/ActionCard';
import { openMyJobs } from '../afterApply';
import { useApplications } from '../hooks/useApplications';
import { formatIndianDate } from '../logic/interview';
import { timelineView } from '../logic/status';
import { hospitalLine } from '@/lib/hospitalLine';

export function ApplicationDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const query = useApplications();
  const view = queryView(query);
  const application = query.data?.find((a) => a.id === id);
  // Client review 2026-12-21 (reload animation): pull to refresh on every screen with server data.
  const { refreshControl, pulled } = useBrandRefresh(query.isRefetching, () => void query.refetch());

  return (
    <Screen testID="application.screen" scroll refreshControl={refreshControl}>
      <RefreshStrip testID="application.refreshStrip" visible={query.isRefetching && !pulled} />
      <View style={styles.stack}>
        {view === 'loading' && <DetailsSkeleton testID="application.loading" />}

        {view === 'offline' && (
          <ErrorState
            testID="application.offline"
            title="You're offline"
            message={ERROR_MESSAGES.network}
            onRetry={() => void query.refetch()}
            retrying={query.isFetching}
          />
        )}

        {view === 'error' && (
          <ErrorState
            testID="application.error"
            message={isApiError(query.error) ? query.error.message : ERROR_MESSAGES.generic}
            onRetry={() => void query.refetch()}
            retrying={query.isFetching}
          />
        )}

        {view === 'ready' && !application && (
          <View testID="application.notfound" style={styles.center}>
            <AppText variant="heading" align="center">
              Application not found
            </AppText>
            <Button
              testID="application.notfound.back"
              label="My jobs"
              size="md"
              fullWidth={false}
              onPress={openMyJobs}
            />
          </View>
        )}

        {application && <Details application={application} />}
      </View>
    </Screen>
  );
}

function Details({ application: a }: { application: Application }) {
  const router = useRouter();
  const place = a.job.city || a.job.location || '';
  const applied = formatIndianDate(a.appliedOn);
  // The terminal note is part of the timeline for a closed application; otherwise it is shown on its own.
  const noteInTimeline = timelineView(a.status).kind === 'message';

  return (
    <>
      <View testID="application.hero" style={[styles.card, styles.identity]}>
        <LogoTile testID="application.logo" name={a.job.hospital} uri={a.job.hospitalLogoUrl} size={48} />
        <View style={styles.text}>
          <AppText variant="title" numberOfLines={2}>
            {a.job.role}
          </AppText>
          <AppText variant="secondary" color="mutedForeground" numberOfLines={3}>
            {hospitalLine(a.job.hospital, place)}
          </AppText>
          {applied ? (
            <View style={styles.applied}>
              <Icon
                testID="application.applied.icon"
                name={{ ios: 'calendar', android: 'calendar_today', web: 'calendar_today' }}
                size={12}
                tintColor={colors.mutedForeground}
              />
              <AppText variant="secondary" color="mutedForeground" tabular style={styles.shrink}>
                {`Applied ${applied}`}
              </AppText>
            </View>
          ) : null}
          <View style={styles.pill}>
            <StatusPill testID="application.status" status={a.status} />
          </View>
        </View>
      </View>

      <ActionCard application={a} />

      <View testID="application.progress" style={styles.card}>
        <AppText variant="heading">Progress</AppText>
        <VerticalTimeline testID="application.timeline" application={a} />
        {a.finalStatusNote && !noteInTimeline ? <AppText>{a.finalStatusNote}</AppText> : null}
      </View>

      <View testID="application.viewjob.card" style={[styles.card, styles.rowCard]}>
        <ListRow
          testID="application.viewjob"
          title="View job"
          titleVariant="rowTitle"
          onPress={() => a.jobId && router.push({ pathname: '/job/[id]', params: { id: a.jobId } })}
        />
      </View>
    </>
  );
}

function DetailsSkeleton({ testID }: { testID: string }) {
  return (
    <View
      testID={testID}
      accessible
      accessibilityLabel="Loading"
      accessibilityRole="progressbar"
      style={styles.stack}
    >
      <View style={styles.identity}>
        <Skeleton width={48} height={48} radius={radius.md} />
        <View style={styles.text}>
          <Skeleton width="70%" height={22} />
          <Skeleton width="50%" height={13} />
          <Skeleton width={96} height={22} radius={radius.full} />
        </View>
      </View>
      <Skeleton width="100%" height={160} radius={radius.md} />
      <Skeleton width="100%" height={200} radius={radius.md} />
    </View>
  );
}

const styles = StyleSheet.create({
  applied: { flexDirection: 'row', alignItems: 'center', gap: spacing['1'] },
  shrink: { flexShrink: 1 },
  // D33: website cards 12 apart.
  stack: { gap: spacing['3'] },
  center: { alignItems: 'center', gap: spacing['3'], paddingVertical: spacing['6'] },
  identity: { flexDirection: 'row', gap: spacing['3'], alignItems: 'flex-start' },
  text: { flexShrink: 1, flexGrow: 1, gap: spacing['0.5'] },
  pill: { marginTop: spacing['1'] },
  card: {
    gap: spacing['3'],
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.cardEdge,
    backgroundColor: colors.surface,
    boxShadow: shadows.card,
    padding: spacing['4'],
  },
  rowCard: { padding: 0, overflow: 'hidden' },
});
