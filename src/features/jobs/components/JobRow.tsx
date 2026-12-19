import { memo } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import type { Job } from '@/api/schemas/jobs';
import { Card } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import { LogoTile } from '@/components/ui/LogoTile';
import { AppText } from '@/components/ui/Text';
import { colors, ICON_BUTTON, logoTints, radius, shadows, spacing } from '@/theme/tokens';

import { formatExp, formatLPA, jobAgeDays, postedLabel } from '../logic/format';
import { MatchRing } from './MatchRing';
import { SaveButton } from './SaveButton';
import { VerifiedBadge } from './VerifiedBadge';
import { withAlpha } from './withAlpha';

const LOGO = 40;
const RING = 40;
const PIN = { ios: 'mappin', android: 'location_on', web: 'location_on' } as const;

/** Website pill-blue / pill-indigo / pill-violet (styles.css): soft fill, AA text, a 1-pt border in the text hue. */
const TAGS = {
  type: { bg: colors.skySoft, fg: colors.skyText },
  exp: { bg: colors.indigoSoft, fg: colors.indigoText },
  salary: { bg: logoTints[5].bg, fg: logoTints[5].fg },
} as const;

type Props = {
  job: Job;
  saved: boolean;
  onToggleSave: (job: Job) => void;
  onOpen: (job: Job) => void;
};

/**
 * D33 job card (UI-ROUND3.md, client #3 and #4): the website JobCard on a phone, used by Home, Search and Saved. One
 * white card per job with a 12-pt gap: logo, hospital + Verified, location, role, specialty, the type / experience /
 * salary pills, then "Today" and the match ring + "View Details". The whole card is one button ("View Details" is
 * drawn inside it, not a second button); the save heart is a sibling target over the top-right corner, never nested
 * (a button inside a button hides it from TalkBack and VoiceOver).
 * testIDs: `job.card|open|title|save|match|logo|verified|details.{id}`, pills `job.type|exp|salary.{id}`.
 */
function JobRowView({ job, saved, onToggleSave, onOpen }: Props) {
  const large = useWindowDimensions().fontScale > 1.3;
  const experience = formatExp(job.experienceMin, job.experienceMax);
  const salary = formatLPA(job.salaryMin, job.salaryMax);
  const match = job.matchPercent != null ? `${Math.round(job.matchPercent)}% match` : null;
  const spoken = [
    `${job.role} at ${job.hospital}`,
    job.hospitalVerified ? 'verified hospital' : null,
    experience,
    job.location,
    salary,
    match,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <View testID={`job.card.${job.id}`} style={styles.wrap}>
      <Card testID={`job.open.${job.id}`} accessibilityLabel={spoken} onPress={() => onOpen(job)}>
        <View testID={`job.top.${job.id}`} style={[styles.top, large && styles.topStacked]}>
          <LogoTile testID={`job.logo.${job.id}`} name={job.hospital} uri={job.hospitalLogoUrl} size={LOGO} />
          <View style={[styles.who, large && styles.whoStacked]}>
            <View style={styles.hospital}>
              <AppText variant="secondary" weight="semibold" numberOfLines={2} style={styles.shrink}>
                {job.hospital}
              </AppText>
              {job.hospitalVerified ? (
                <View testID={`job.verified.${job.id}`}>
                  <VerifiedBadge />
                </View>
              ) : null}
            </View>
            {job.location ? (
              <View style={styles.place}>
                <Icon name={PIN} tintColor={colors.mutedForeground} size={12} />
                <AppText variant="secondary" color="mutedForeground" numberOfLines={2} style={styles.shrink}>
                  {job.location}
                </AppText>
              </View>
            ) : null}
          </View>
        </View>

        <AppText testID={`job.title.${job.id}`} variant="rowTitle" numberOfLines={2} style={styles.role}>
          {job.role}
        </AppText>
        {job.specialty ? (
          <AppText variant="secondary" color="mutedForeground" numberOfLines={1}>
            {job.specialty}
          </AppText>
        ) : null}

        <View style={styles.tags}>
          {job.type ? <Tag testID={`job.type.${job.id}`} label={job.type} tone={TAGS.type} /> : null}
          {experience ? <Tag testID={`job.exp.${job.id}`} label={experience} tone={TAGS.exp} /> : null}
          {salary ? <Tag testID={`job.salary.${job.id}`} label={salary} tone={TAGS.salary} tabular /> : null}
        </View>

        <View style={styles.bottom}>
          <AppText variant="caption" weight="regular" color="mutedForeground" style={styles.shrink}>
            {postedLabel(jobAgeDays(job))}
          </AppText>
          <View style={styles.actions}>
            {job.matchPercent != null ? (
              <MatchRing testID={`job.match.${job.id}`} value={job.matchPercent} size={RING} />
            ) : null}
            {/* Website "View Details" (Button size sm, navy). Drawn only: the card itself is the button. */}
            <View testID={`job.details.${job.id}`} style={styles.details}>
              <AppText variant="caption" color="primaryForeground" numberOfLines={1}>
                View Details
              </AppText>
            </View>
          </View>
        </View>
      </Card>
      <View style={styles.save}>
        <SaveButton testID={`job.save.${job.id}`} saved={saved} onPress={() => onToggleSave(job)} />
      </View>
    </View>
  );
}

function Tag({
  testID,
  label,
  tone,
  tabular,
}: {
  testID: string;
  label: string;
  tone: { bg: string; fg: string };
  tabular?: boolean;
}) {
  return (
    <View
      testID={testID}
      style={[styles.tag, { backgroundColor: tone.bg, borderColor: withAlpha(tone.fg, 0.22) }]}
    >
      <AppText variant="caption" tabular={tabular} numberOfLines={1} style={{ color: tone.fg }}>
        {label}
      </AppText>
    </View>
  );
}

export const JobRow = memo(JobRowView);

const styles = StyleSheet.create({
  // Website: separate cards, 16-pt side margins, 12-pt gap (client #4).
  wrap: { marginHorizontal: spacing['4'], marginBottom: spacing['3'] },
  // Room on the right for the save heart that sits over the corner.
  // Large text: the hospital block goes under the logo at full width, so Android never splits a word (phone, 2026-12-20).
  topStacked: { flexDirection: 'column' },
  whoStacked: { flex: 0, alignSelf: 'stretch' },
  top: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing['3'],
    paddingRight: ICON_BUTTON - spacing['2'],
  },
  who: { flex: 1, gap: spacing['1'] },
  hospital: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: spacing['1'] + spacing['0.5'],
    rowGap: spacing['0.5'],
  },
  place: { flexDirection: 'row', alignItems: 'center', gap: spacing['1'] },
  shrink: { flexShrink: 1 },
  role: { marginTop: spacing['3'] },
  tags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing['1'] + spacing['0.5'],
    marginTop: spacing['3'],
  },
  tag: {
    borderWidth: 1,
    borderRadius: radius.full,
    paddingHorizontal: spacing['2'] + spacing['0.5'],
    paddingVertical: spacing['1'],
  },
  bottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing['2'],
    marginTop: spacing['4'],
    paddingTop: spacing['3'],
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.separator,
  },
  actions: { flexDirection: 'row', alignItems: 'center', gap: spacing['3'] },
  details: {
    minHeight: 32,
    justifyContent: 'center',
    paddingHorizontal: spacing['3'],
    borderRadius: radius.sm,
    backgroundColor: colors.primary,
    boxShadow: shadows.soft,
  },
  save: { position: 'absolute', top: spacing['1'], right: spacing['1'] },
});
