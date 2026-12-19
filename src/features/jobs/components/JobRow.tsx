import { memo } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import type { Job } from '@/api/schemas/jobs';
import { Card } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import { LogoTile } from '@/components/ui/LogoTile';
import { AppText } from '@/components/ui/Text';
import { colors, ICON_BUTTON, logoTints, radius, spacing } from '@/theme/tokens';

import { formatExp, formatLPA, jobAgeDays, postedLabel } from '../logic/format';
import { applicantsText, isEarlyApplicantJob } from '../logic/applicants';
import { MatchRing } from './MatchRing';
import { SaveButton } from './SaveButton';
import { VerifiedBadge } from './VerifiedBadge';
import { withAlpha } from './withAlpha';

const LOGO = 40;
const RING = 40;
const PIN = { ios: 'mappin', android: 'location_on', web: 'location_on' } as const;
const EARLY_LABEL = 'Be an early applicant';

/** Website pill-blue / pill-indigo / pill-violet (styles.css): soft fill, AA text, a 1-pt border in the text hue. */
const TAGS = {
  type: { bg: colors.skySoft, fg: colors.skyText },
  exp: { bg: colors.indigoSoft, fg: colors.indigoText },
  salary: { bg: logoTints[5].bg, fg: logoTints[5].fg },
  shift: { bg: colors.muted, fg: colors.foreground },
  early: { bg: colors.successSoft, fg: colors.successText },
} as const;

type Props = {
  job: Job;
  saved: boolean;
  onToggleSave: (job: Job) => void;
  onOpen: (job: Job) => void;
};

/**
 * D33 job card (UI-ROUND3.md, client #3 and #4): the website JobCard on a phone, used by Home, Search and Saved. One
 * white card per job with a 12-pt gap: logo, hospital + Verified, location, role, specialty (· sub-speciality), the
 * type / experience / salary / shift pills (+ "Be an early applicant"), then the age and applicant count with the match
 * ring. D36 (client 2026-12-20): no "View Details" button, a shorter card (item 12), the applicant count and early tag
 * (item 14), shift and sub-speciality (item 20). The whole card is one button; the save heart is a sibling target over
 * the top-right corner, never nested (a button inside a button hides it from TalkBack and VoiceOver).
 * testIDs: `job.card|open|title|save|match|logo|verified|specialty|bottom|applicants.{id}`, pills
 * `job.type|exp|salary|shift|early.{id}`.
 */
function JobRowView({ job, saved, onToggleSave, onOpen }: Props) {
  const large = useWindowDimensions().fontScale > 1.3;
  const experience = formatExp(job.experienceMin, job.experienceMax);
  const salary = formatLPA(job.salaryMin, job.salaryMax);
  const match = job.matchPercent != null ? `${Math.round(job.matchPercent)}% match` : null;
  const applicants = applicantsText(job.applicants);
  const early = isEarlyApplicantJob(job.applicants);
  const specialty = [job.specialty, job.subSpecialty].filter(Boolean).join(' · ');
  const spoken = [
    `${job.role} at ${job.hospital}`,
    job.hospitalVerified ? 'verified hospital' : null,
    experience,
    job.location,
    salary,
    match,
    early ? EARLY_LABEL : null,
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
        {specialty ? (
          <AppText
            testID={`job.specialty.${job.id}`}
            variant="secondary"
            color="mutedForeground"
            numberOfLines={1}
          >
            {specialty}
          </AppText>
        ) : null}

        <View style={styles.tags}>
          {job.type ? <Tag testID={`job.type.${job.id}`} label={job.type} tone={TAGS.type} /> : null}
          {experience ? <Tag testID={`job.exp.${job.id}`} label={experience} tone={TAGS.exp} /> : null}
          {salary ? <Tag testID={`job.salary.${job.id}`} label={salary} tone={TAGS.salary} tabular /> : null}
          {job.shift ? <Tag testID={`job.shift.${job.id}`} label={job.shift} tone={TAGS.shift} /> : null}
          {early ? <Tag testID={`job.early.${job.id}`} label={EARLY_LABEL} tone={TAGS.early} /> : null}
        </View>

        <View testID={`job.bottom.${job.id}`} style={styles.bottom}>
          <View style={styles.shrink}>
            <AppText variant="caption" weight="regular" color="mutedForeground">
              {postedLabel(jobAgeDays(job))}
            </AppText>
            {applicants ? (
              <AppText
                testID={`job.applicants.${job.id}`}
                variant="caption"
                weight="regular"
                color="mutedForeground"
                numberOfLines={2}
              >
                {applicants}
              </AppText>
            ) : null}
          </View>
          {job.matchPercent != null ? (
            <MatchRing testID={`job.match.${job.id}`} value={job.matchPercent} size={RING} />
          ) : null}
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
  role: { marginTop: spacing['2'] },
  tags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing['1'] + spacing['0.5'],
    marginTop: spacing['2'],
  },
  tag: {
    borderWidth: 1,
    borderRadius: radius.full,
    paddingHorizontal: spacing['2'] + spacing['0.5'],
    paddingVertical: spacing['1'],
  },
  // D36 item 12: no rule and no "View Details" button: a shorter card, so three or more fit on a phone screen.
  bottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing['2'],
    marginTop: spacing['2'],
  },
  save: { position: 'absolute', top: spacing['1'], right: spacing['1'] },
});
