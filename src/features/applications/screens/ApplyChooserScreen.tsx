// Apply (website: routes/apply.$jobId.index.tsx), simplified for the app (D36 item 13, client approved): with a profile,
// one main button "Apply with my profile" (the website's Quick Apply), a smaller "Use a different CV" (Upload CV), then
// the job's own questions. Without a profile the form is the only way (the website locks CV upload until it is done
// once), so the one action is "Start form". The website's three method cards and long explanations are left out.
// testIDs stay: `apply.quick` (main), `apply.choice.upload`, `apply.choice.form`, `apply.quick.card` (the bar).
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { CustomFieldResponses } from '@/api/schemas/applications';
import type { Job } from '@/api/schemas/jobs';
import { Button, PROGRESS } from '@/components/ui/Button';
import { Panel } from '@/components/ui/Panel';
import { StickyActionBar } from '@/components/ui/StickyActionBar';
import { AppText } from '@/components/ui/Text';
import { useFieldScroll } from '@/components/ui/useFieldScroll';
import { announce } from '@/lib/announce';
import { haptic } from '@/lib/haptics';
import { spacing } from '@/theme/tokens';

import { leaveToSearch } from '../afterApply';
import { ApplyBody, ApplyFrame, type ApplyReady } from '../components/ApplyFrame';
import { ApplyingForCard } from '../components/ApplyingForCard';
import { JobQuestionsForm } from '../components/JobQuestionsForm';
import { useQuickApply } from '../hooks/useApply';
import { type AnswerProblem, answersForSubmit, firstProblem } from '../logic/customFields';

const ICONS = {
  bolt: { ios: 'bolt.fill', android: 'bolt', web: 'bolt' },
  form: { ios: 'doc.text', android: 'description', web: 'description' },
} as const;

export function ApplyChooserScreen() {
  const { jobId } = useLocalSearchParams<{ jobId: string }>();
  return (
    <ApplyFrame prefix="apply" jobId={jobId}>
      {(ready) => <Chooser {...ready} />}
    </ApplyFrame>
  );
}

function Chooser({ job, me, hasFormCv, onSubmitted }: ApplyReady) {
  const router = useRouter();
  const quick = useQuickApply();
  const [answers, setAnswers] = useState<CustomFieldResponses>({});
  const [problem, setProblem] = useState<AnswerProblem>();
  const fields = job.customApplicationFields;
  const quickOpen = hasFormCv && !!me;

  const { scrollRef, onLayoutOf, scrollToField } = useFieldScroll();

  useEffect(() => {
    // The success haptic comes with the success toast (R3 #7: one source).
    // Button to progress (client list 2026-12-18): the check shows for a moment, then Search opens (D36 item 7).
    if (!quick.isSuccess) return;
    const t = setTimeout(leaveToSearch, PROGRESS.successMs);
    return () => clearTimeout(t);
  }, [quick.isSuccess]);

  const onQuickApply = () => {
    if (!me) return;
    const found = firstProblem(fields, answers);
    if (found) {
      // R3 #1: the error sits under its question, maybe off-screen: bring it into view, buzz "error" and speak it.
      // The field speaks a new message itself; the same message again (a second refused tap) is spoken here.
      haptic('error');
      if (problem?.fieldId === found.fieldId && problem.message === found.message) announce(found.message);
      setProblem(found);
      scrollToField(['questions', found.fieldId]);
      return;
    }
    setProblem(undefined);
    haptic('medium');
    quick.mutate({ jobId: job.id, me, answers: answersForSubmit(fields, answers) }, { onSuccess: onSubmitted });
  };

  const open = (screen: '/apply/[jobId]/form' | '/apply/[jobId]/upload') =>
    router.push({ pathname: screen, params: { jobId: job.id } });

  if (!quickOpen || !me) {
    return (
      <ApplyBody
        prefix="apply"
        scrollRef={scrollRef}
        bar={
          <StickyActionBar testID="apply.start.card">
            <Button
              testID="apply.choice.form"
              label="Start form"
              accessibilityLabel="Start form"
              icon={ICONS.form}
              size="md"
              onPress={() => open('/apply/[jobId]/form')}
            />
          </StickyActionBar>
        }
      >
        <ApplyingForCard job={job} />
        <Panel testID="apply.start" tone="neutral" title="Build your profile to apply">
          <AppText color="mutedForeground">Fill in your profile once. After that you can apply with one tap.</AppText>
        </Panel>
      </ApplyBody>
    );
  }

  const bar = (
    <StickyActionBar testID="apply.quick.card">
      <View testID="apply.bar.stack" style={styles.stack}>
        <Button
          testID="apply.quick"
          label={quick.isPending ? 'Submitting…' : 'Apply with my profile'}
          accessibilityLabel="Apply with my profile"
          icon={ICONS.bolt}
          size="md"
          progress={quick.isPending ? 'indeterminate' : undefined}
          success={quick.isSuccess}
          disabled={quick.isSuccess}
          onPress={onQuickApply}
        />
        <Button
          testID="apply.choice.upload"
          label="Use a different CV"
          accessibilityLabel="Use a different CV"
          variant="ghost"
          size="sm"
          disabled={quick.isPending || quick.isSuccess}
          onPress={() => open('/apply/[jobId]/upload')}
        />
      </View>
    </StickyActionBar>
  );

  return (
    <ApplyBody prefix="apply" bar={bar} scrollRef={scrollRef}>
      <ApplyingForCard job={job} />

      {fields.length > 0 && (
        <View testID="apply.questions.group" style={styles.questions} onLayout={onLayoutOf('questions')}>
          <JobQuestionsForm
            testID="apply.questions"
            title="Answer these job-specific questions"
            fields={fields}
            values={answers}
            onChange={(next) => {
              setAnswers(next);
              setProblem(undefined);
            }}
            disabled={quick.isPending}
            problem={problem}
            onLayoutOf={onLayoutOf}
          />
        </View>
      )}
    </ApplyBody>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing['1'] },
  questions: { gap: spacing['2'] },
});

export type { Job };
