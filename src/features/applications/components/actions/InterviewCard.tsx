// Interview Scheduled: date and place, then Accept, Request Reschedule or Decline (website: CandidateActionCard.tsx).
// Decline is final, so it is held to confirm (client list 2026-12-18); screen readers and Reduce Motion keep the D26
// dialog. Accept turns into a progress bar while the answer is sent. Everything waits for the server's answer.
// Round 2: the website's colours too: indigo Accept with a check, indigo outline Reschedule, red outline Decline.
// Client review 2026-12-12 ("too filled"): the website panel. The facts on one text size with bold labels, Join Meeting
// as an inline underlined link, and Accept / Request Reschedule / Decline as small buttons in one wrapping row.
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { Application } from '@/api/schemas/applications';
import { Button } from '@/components/ui/Button';
import { HoldButton } from '@/components/ui/HoldButton';
import { Icon } from '@/components/ui/Icon';
import { AppText } from '@/components/ui/Text';
import { TextInput } from '@/components/ui/TextInput';
import { confirmAction } from '@/lib/confirm';
import { useOpenLink } from '@/features/jobs/components/listings/useOpenLink';
import { colors, spacing } from '@/theme/tokens';

import { useRespond } from '../../hooks/useRespond';
import { formatIstDateTime, interviewPlace } from '../../logic/interview';
import { CardFrame } from './CardFrame';

const CALENDAR = { ios: 'calendar', android: 'calendar_month', web: 'calendar_month' } as const;
const LINK = { ios: 'link', android: 'link', web: 'link' } as const;
const CHECK = { ios: 'checkmark.circle', android: 'check_circle', web: 'check_circle' } as const;

export function InterviewCard({ application: a }: { application: Application }) {
  const respond = useRespond();
  const openLink = useOpenLink();
  const [rescheduling, setRescheduling] = useState(false);
  const [note, setNote] = useState('');
  const place = interviewPlace(a);
  const busy = respond.isPending;
  const accepting = respond.variables?.id === a.id && respond.variables.status === 'InterviewAccepted';

  const send = (status: string, withNote?: string) => respond.mutate({ id: a.id, status, note: withNote });
  const askDecline = () =>
    confirmAction({
      title: 'Decline this interview?',
      message: 'This cannot be undone. The hospital will be told you are not taking part.',
      confirmLabel: 'Decline',
    });

  return (
    <CardFrame status={a.status} icon={CALENDAR} title="Interview Scheduled">
      <View style={styles.body}>
        <View style={styles.when}>
          {/* A date, not a section: no header role (R3 a11y P3-4). */}
          <Fact label="Date:" value={formatIstDateTime(a.interviewDate)} tabular />
          {a.interviewType ? <Fact label="Type:" value={a.interviewType} /> : null}
          {place.kind === 'link' ? (
            <View style={styles.linkRow}>
              <AppText weight="semibold">Link:</AppText>
              <Pressable
                testID="action.interview.join"
                accessibilityRole="link"
                accessibilityLabel="Join meeting"
                hitSlop={{ top: 12, bottom: 12, left: 4, right: 4 }}
                onPress={() => openLink(place.url)}
                style={styles.link}
              >
                <Icon
                  testID="action.interview.join.icon"
                  name={LINK}
                  size={14}
                  tintColor={colors.brandText}
                />
                {/* A drawn line: text decoration did not show on the phone (round 2 review). */}
                <View testID="action.interview.join.underline" style={styles.underline}>
                  <AppText weight="medium" color="brandText">
                    Join Meeting
                  </AppText>
                </View>
              </Pressable>
            </View>
          ) : (
            <Fact label={place.label.trim()} value={place.text} />
          )}
          {a.interviewerName ? <Fact label="Interviewer:" value={a.interviewerName} /> : null}
        </View>

        {rescheduling ? (
          <View style={styles.actions}>
            <TextInput
              testID="action.interview.note"
              label="Your availability"
              placeholder="Please provide your availability for rescheduling..."
              value={note}
              onChangeText={setNote}
              multiline
              editable={!busy}
            />
            <Button
              testID="action.interview.reschedule.submit"
              label="Submit Request"
              size="md"
              loading={busy}
              disabled={!note.trim()}
              onPress={() => send('RescheduleRequested', note)}
            />
            <Button
              testID="action.interview.reschedule.cancel"
              label="Cancel"
              variant="ghost"
              size="md"
              disabled={busy}
              onPress={() => setRescheduling(false)}
            />
          </View>
        ) : (
          <View testID="action.interview.answers" style={styles.answers}>
            <Button
              testID="action.interview.accept"
              label="Accept"
              accessibilityLabel="Accept interview"
              variant="indigo"
              icon={CHECK}
              size="sm"
              fullWidth={false}
              haptic="medium"
              disabled={busy}
              progress={accepting && respond.isPending ? 'indeterminate' : undefined}
              success={accepting && respond.isSuccess}
              onPress={() => send('InterviewAccepted')}
            />
            <Button
              testID="action.interview.reschedule"
              label="Request Reschedule"
              accessibilityLabel="Request reschedule"
              variant="indigoOutline"
              size="sm"
              fullWidth={false}
              disabled={busy}
              onPress={() => setRescheduling(true)}
            />
            <HoldButton
              testID="action.interview.decline"
              label="Decline"
              hint="Hold to decline"
              accessibilityLabel="Decline interview"
              disabled={busy}
              confirmDialog={askDecline}
              onConfirm={() => send('InterviewDeclined')}
            />
          </View>
        )}
      </View>
    </CardFrame>
  );
}

/** One website fact line: "<strong>Label:</strong> value", all at body size. */
function Fact({ label, value, tabular }: { label: string; value: string; tabular?: boolean }) {
  return (
    <AppText>
      <AppText weight="semibold">{`${label} `}</AppText>
      <AppText accessibilityRole="text" tabular={tabular}>
        {value}
      </AppText>
    </AppText>
  );
}

const styles = StyleSheet.create({
  body: { gap: spacing['3'] },
  when: { gap: spacing['1'] },
  linkRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing['1'] },
  link: { flexDirection: 'row', alignItems: 'center', gap: spacing['1'] },
  underline: { borderBottomWidth: 1, borderColor: colors.brandText },
  actions: { gap: spacing['2'] },
  answers: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing['2'] },
});
