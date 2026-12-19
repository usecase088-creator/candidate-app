// Interview Scheduled: date and place, then Accept, Request Reschedule or Decline (website: CandidateActionCard.tsx).
// Decline is final, so it is held to confirm (client list 2026-12-18); screen readers and Reduce Motion keep the D26
// dialog. Accept turns into a progress bar while the answer is sent. Everything waits for the server's answer.
// Round 2: the website's colours too: indigo Accept with a check, indigo outline Reschedule, red outline Decline.
// Client review 2026-12-12 ("too filled"): the website panel. The facts on one text size with bold labels.
// Review D35: the three answers stack at one width, one height (44 pt) and one radius, Accept first; the website's
// "Request Reschedule" does not fit half a card at 320 pt, so no side-by-side row. A caption says Decline is held. Join Meeting is a real button with a video icon.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Application } from '@/api/schemas/applications';
import { Button } from '@/components/ui/Button';
import { HoldButton } from '@/components/ui/HoldButton';
import { AppText } from '@/components/ui/Text';
import { TextInput } from '@/components/ui/TextInput';
import { confirmAction } from '@/lib/confirm';
import { useOpenLink } from '@/features/jobs/components/listings/useOpenLink';
import { spacing } from '@/theme/tokens';

import { useRespond } from '../../hooks/useRespond';
import { formatIstDateTime, interviewPlace } from '../../logic/interview';
import { CardFrame } from './CardFrame';

const CALENDAR = { ios: 'calendar', android: 'calendar_month', web: 'calendar_month' } as const;
const VIDEO = { ios: 'video', android: 'videocam', web: 'videocam' } as const;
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
          {place.kind === 'link' ? null : <Fact label={place.label.trim()} value={place.text} />}
          {a.interviewerName ? <Fact label="Interviewer:" value={a.interviewerName} /> : null}
        </View>

        {place.kind === 'link' ? (
          <Button
            testID="action.interview.join"
            label="Join Meeting"
            accessibilityLabel="Join meeting"
            variant="indigoOutline"
            icon={VIDEO}
            size="md"
            onPress={() => openLink(place.url)}
          />
        ) : null}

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
              size="md"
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
              size="md"
              disabled={busy}
              onPress={() => setRescheduling(true)}
            />
            <HoldButton
              testID="action.interview.decline"
              label="Decline"
              hint="Hold to decline"
              accessibilityLabel="Decline interview"
              size="md"
              fullWidth
              disabled={busy}
              confirmDialog={askDecline}
              onConfirm={() => send('InterviewDeclined')}
            />
            <AppText
              testID="action.interview.decline.caption"
              variant="caption"
              color="mutedForeground"
              align="center"
            >
              Press and hold Decline to confirm
            </AppText>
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
  actions: { gap: spacing['2'] },
  answers: { gap: spacing['2'] },
});
