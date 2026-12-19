// The 16-step profile form (website ProfileFormWizard). As on the website, nothing is sent to the server before the
// last step: until then the draft (and picked vault files) stay on the phone, per user, so the candidate can stop and
// come back, and becomes eligible for Quick Apply at the same point as on the website. The final save is safe to retry:
// files uploaded by a save that failed later are remembered and not uploaded again.
// The sign-in phone and email are shown, never edited (B8). A Profile tab section can open the form at its step
// (`?step=<index>`). After the save the CV preview opens, like the website (redirectTo "/cv-preview").
// Apply mode (website ProfileFormWizard applyMode, route apply/[jobId]/form): the same steps for one job, its questions
// on the Review step and "Submit application", which sends the application instead of saving the profile.
import { useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { type ComponentRef, Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import type { CustomFieldResponses, UploadedFile } from '@/api/schemas/applications';
import type { CandidateMe, SupportingDocument } from '@/api/schemas/candidate';
import type { Job } from '@/api/schemas/jobs';
import { Button, PROGRESS } from '@/components/ui/Button';
import { ErrorState } from '@/components/ui/ErrorState';
import { FormErrorBox } from '@/components/ui/FormErrorBox';
import { Pill } from '@/components/ui/Pill';
import { Screen } from '@/components/ui/Screen';
import { Separator } from '@/components/ui/Separator';
import { Skeleton } from '@/components/ui/Skeleton';
import { StickyActionBar } from '@/components/ui/StickyActionBar';
import { AppText } from '@/components/ui/Text';
import { useToast } from '@/components/ui/Toast';
import { useKeyboardScroll } from '@/components/ui/useKeyboardScroll';
import { leaveToSearch, viewApplicationAction } from '@/features/applications/afterApply';
import { applicationsApi } from '@/features/applications/applicationsApi';
import { JobQuestionsForm } from '@/features/applications/components/JobQuestionsForm';
import { APPLICATIONS_KEY } from '@/features/applications/hooks/queryKeys';
import {
  type AnswerProblem,
  answersForSubmit,
  firstProblem,
} from '@/features/applications/logic/customFields';
import { applyRefusalText, failureText, isConflict } from '@/features/applications/messages';
import { useSession } from '@/features/auth/sessionStore';
import { MATCH_PROFILE_KEY } from '@/features/jobs/hooks/queryKeys';
import { queryView } from '@/features/jobs/hooks/queryView';
import { askPushAfterApply } from '@/features/push/pushService';
import { MAX_VAULT_FILES, validateCvFile } from '@/features/uploads/logic/files';
import { uploadCv, uploadSupportingDocuments } from '@/features/uploads/uploadsApi';
import { announce } from '@/lib/announce';
import { haptic } from '@/lib/haptics';
import { colors, radius, spacing } from '@/theme/tokens';

import { VaultSection } from '../components/VaultSection';
import { BuilderOverview } from '../builder/components/BuilderOverview';
import { CvMiniPreview } from '../builder/components/CvMiniPreview';
import { FormField } from '../builder/components/FormField';
import { SalaryRange } from '../builder/components/SalaryRange';
import { type BuilderDraft, clearDraft, loadDraft, type PendingFile, saveDraft } from '../builder/draftStore';
import { type Block, type FieldSpec, stepBlocks } from '../builder/formSpec';
import { type Draft, draftFromMe, type ProfileJson, profileFromDraft } from '../builder/model';
import { LAST_STEP, STEPS } from '../builder/options';
import { builderReadiness } from '../builder/readiness';
import { validateStep } from '../builder/validation';
import { CANDIDATE_ME_KEY, useCandidateMe } from '../hooks/useCandidateMe';
import { profileApi } from '../profileApi';

type Row = Record<string, unknown>;

const TRASH = { ios: 'trash', android: 'delete', web: 'delete' } as const;
const PLUS = { ios: 'plus', android: 'add', web: 'add' } as const;

/** The draft this user left on the phone: undefined while reading, null when there is none. */
function useStoredDraft(userId: string | undefined): BuilderDraft | null | undefined {
  const [loaded, setLoaded] = useState<{ userId: string; draft: BuilderDraft | null }>();
  useEffect(() => {
    if (!userId) return;
    let live = true;
    void loadDraft(userId).then((draft) => live && setLoaded({ userId, draft }));
    return () => {
      live = false;
    };
  }, [userId]);
  if (!userId) return null; // signed in offline without a saved user: no draft is kept
  return loaded?.userId === userId ? loaded.draft : undefined;
}

export function ProfileBuilderScreen() {
  const query = useCandidateMe();
  const userId = useSession((s) => s.user?.id);
  const stored = useStoredDraft(userId);
  const view = queryView(query);
  const ready = view === 'ready' && query.data && stored !== undefined;
  const params = useLocalSearchParams<{ step?: string }>();
  const startStep = params.step === undefined ? undefined : clampStep(Number(params.step));
  return (
    <>
      {ready ? (
        <Builder me={query.data} stored={stored} userId={userId} startStep={startStep} />
      ) : (
        <Screen testID="builder.screen" scroll>
          {view === 'error' || view === 'offline' ? (
            <ErrorState
              testID="builder.loadError"
              message={view === 'offline' ? "You're offline." : 'We could not load your profile.'}
              onRetry={() => void query.refetch()}
              retrying={query.isFetching}
            />
          ) : (
            <View testID="builder.loading" accessible accessibilityLabel="Loading" style={styles.loading}>
              <Skeleton width={96} height={13} />
              <Skeleton width="100%" height={4} radius={radius.full} />
              <Skeleton width="70%" height={22} />
              <Skeleton width="100%" height={48} radius={radius.md} />
              <Skeleton width="100%" height={48} radius={radius.md} />
            </View>
          )}
        </Screen>
      )}
    </>
  );
}

/**
 * The form in apply mode for `job` (route apply/[jobId]/form; the screen around it handles loading and "Already
 * applied"). No draft is read or written: like the website's apply form, what is typed lives on this screen only, so
 * the candidate's own profile draft (D29.3) is never replaced or cleared by an application, and picked files are not
 * copied next to that draft either.
 */
export function ApplyProfileForm({
  me,
  job,
  onSubmitted,
}: {
  me: CandidateMe;
  job: Job;
  /** ApplyFrame: keep this form after a successful submit instead of showing "Already applied". */
  onSubmitted?: () => void;
}) {
  const userId = useSession((s) => s.user?.id);
  return (
    <Builder me={me} stored={null} userId={userId} startStep={0} applyJob={job} onSubmitted={onSubmitted} />
  );
}

const VAULT_STEP = 14;
const clampStep = (n: number) => (Number.isInteger(n) ? Math.min(Math.max(n, 0), LAST_STEP) : 0);

/** Website formatResponseValue, with an empty answer shown as unanswered. */
function formatAnswer(value: unknown): string {
  if (value === undefined || value === null || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return String(value);
}

function Builder({
  me,
  stored,
  userId,
  startStep,
  applyJob,
  onSubmitted,
}: {
  me: CandidateMe;
  stored: BuilderDraft | null;
  userId: string | undefined;
  /** Step asked for by a Profile tab section; otherwise the stored step. */
  startStep?: number;
  /** Apply mode: the job this form applies to. */
  applyJob?: Job;
  onSubmitted?: () => void;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const toast = useToast();
  const fields = applyJob?.customApplicationFields ?? [];
  const [answers, setAnswers] = useState<CustomFieldResponses>({});
  const [problem, setProblem] = useState<AnswerProblem>();
  const questionsY = useRef(0);
  // The job attachment that went up for a refused application: a retry applies again without a second upload.
  const uploadedCv = useRef<{ uri: string; cv: UploadedFile } | null>(null);
  const [draft, setDraft] = useState<Draft>(() => stored?.draft ?? draftFromMe(me));
  const [step, setStep] = useState(() => startStep ?? clampStep(stored?.step ?? 0));
  const [pending, setPending] = useState<PendingFile[]>(() => stored?.pending ?? []);
  const [uploaded, setUploaded] = useState<SupportingDocument[]>(() => stored?.uploaded ?? []);
  const [saving, setSaving] = useState(false);
  // Button to progress (client list 2026-12-18), apply mode: a sweeping bar while sending, then a check.
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string>();
  // Files already on the server: kept with every save (only files picked now can be removed, as on the website).
  const saved = me.supportingDocuments ?? [];
  // The picture lives on the account record. The profile JSON can hold an old copy, and the server writes whatever
  // the profile says, so the current picture is put into every save.
  const base: ProfileJson = {
    ...(me.profile ?? {}),
    ...(me.avatarUrl
      ? { avatarUrl: me.avatarUrl, avatarCloudinaryId: me.avatarCloudinaryId ?? undefined }
      : {}),
  };

  // The form scrolls on its own (the action bar sits under it, not in it): a new step starts at the top, a
  // field focused just before the keyboard opens is scrolled above it (Screen does the same in scroll mode).
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const offset = useRef(0);
  // R3 a11y P2-14: the whole content changes but focus stays on Continue: say which step this is.
  const shownStep = useRef(step);
  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
    if (shownStep.current === step) return;
    shownStep.current = step;
    announce(`Step ${step + 1} of ${STEPS.length}, ${STEPS[step]!.label}`);
  }, [step]);
  useKeyboardScroll(
    (y) => scrollRef.current?.scrollTo({ y, animated: true }),
    () => offset.current,
  );

  /** Writes the draft to the phone. A failed write must not stop the form: the draft is still on screen. */
  const keep = (patch: Partial<BuilderDraft>) =>
    userId && !applyJob
      ? saveDraft(userId, { step, draft, pending, uploaded, ...patch }).catch(() => undefined)
      : Promise.resolve();

  const goTo = (n: number) => {
    setStep(n);
    void keep({ step: n });
  };
  const set = (key: string, value: unknown) => setDraft((d) => ({ ...d, [key]: value }));
  /** The message sits at the end of the form, above the bar: bring it into view. */
  const showError = (message: string) => {
    setError(message);
    scrollRef.current?.scrollToEnd({ animated: true });
  };

  function onNext() {
    const problem = validateStep(step, draft);
    if (problem) return showError(problem);
    setError(undefined);
    goTo(step + 1);
  }

  /**
   * Uploads what is still waiting, in groups the server accepts, remembering each group as soon as it is up.
   * `failed`: a group did not go up; what went up before it is in `done`.
   */
  async function uploadWaiting(): Promise<{ done: SupportingDocument[]; failed: boolean }> {
    let done = uploaded;
    let waiting = pending;
    while (waiting.length > 0) {
      const group = waiting.slice(0, MAX_VAULT_FILES);
      let result;
      try {
        result = await uploadSupportingDocuments(group);
      } catch {
        return { done, failed: true };
      }
      done = [
        ...done,
        ...result.map((u) => ({
          name: u.name ?? 'Document',
          url: u.url,
          publicId: u.publicId,
          mime: u.mime ?? null,
        })),
      ];
      waiting = waiting.slice(group.length);
      setUploaded(done);
      setPending(waiting);
      await keep({ pending: waiting, uploaded: done });
    }
    return { done, failed: false };
  }

  /** Website applyMode submit: the questions, the first picked file as this job's CV, then the application. */
  async function submitApplication(job: Job) {
    const found = firstProblem(fields, answers);
    if (found) {
      // As on the apply chooser: buzz, bring the question into view, the message sits under it (spoken again if same).
      haptic('error');
      if (problem?.fieldId === found.fieldId && problem.message === found.message) announce(found.message);
      setProblem(found);
      scrollRef.current?.scrollTo({ y: questionsY.current, animated: true });
      return;
    }
    setProblem(undefined);
    const attachment = pending[0];
    const fileProblem = attachment ? validateCvFile(attachment) : undefined;
    if (fileProblem) return showError(fileProblem);
    haptic('medium');
    setSaving(true);
    try {
      let cv: UploadedFile | undefined;
      if (attachment) {
        cv = uploadedCv.current?.uri === attachment.uri ? uploadedCv.current.cv : undefined;
        if (!cv) {
          try {
            cv = await uploadCv(attachment);
          } catch (e) {
            toast.show(failureText(e, 'Failed to upload CV file'), { variant: 'error' });
            return;
          }
          uploadedCv.current = { uri: attachment.uri, cv };
        }
      }
      const application = await applicationsApi.applyWithForm(
        job.id,
        profileFromDraft(draft, base),
        answersForSubmit(fields, answers),
        cv,
        attachment ? { name: attachment.name, mime: attachment.mime ?? undefined } : undefined,
      );
      toast.show('Application submitted!', { variant: 'success', action: viewApplicationAction(application.id) });
      // The server stores the form profile on the candidate (syncFormProfile): the cached rows are out of date.
      void queryClient.invalidateQueries({ queryKey: APPLICATIONS_KEY });
      void queryClient.invalidateQueries({ queryKey: CANDIDATE_ME_KEY });
      void queryClient.invalidateQueries({ queryKey: MATCH_PROFILE_KEY });
      void askPushAfterApply();
      onSubmitted?.();
      setSubmitted(true);
      await new Promise((resolve) => setTimeout(resolve, PROGRESS.successMs));
      // Same as Quick Apply: Search with the user's search (D36 item 7; the website goes to "/applications").
      leaveToSearch();
    } catch (e) {
      // D27 item 8: the website sentence for a refusal, else the server's reason (4xx) or the website headline.
      const text = applyRefusalText(e) ?? failureText(e, 'Failed to submit application', { reasonOnly: true });
      toast.show(text, { variant: 'error' });
      // 409: the list now holds the application, so the screen says "Already applied".
      if (isConflict(e)) void queryClient.invalidateQueries({ queryKey: APPLICATIONS_KEY });
    } finally {
      setSaving(false);
    }
  }

  async function onSubmit() {
    for (let i = 0; i < LAST_STEP; i++) {
      const problem = validateStep(i, draft);
      if (problem) {
        setError(problem);
        goTo(i);
        return;
      }
    }
    setError(undefined);
    if (applyJob) return submitApplication(applyJob);
    setSaving(true);
    try {
      const { done, failed } = await uploadWaiting();
      // Website: a failed upload is not fatal; the profile is saved without the attachments.
      if (failed) {
        toast.show('Could not upload documents to cloud — profile will be saved without the attachments.', {
          variant: 'error',
        });
      }
      // The server replaces the stored list as a whole, so the files already there go with the new ones.
      const updated = await profileApi.save(profileFromDraft(draft, base), [...saved, ...done]);
      queryClient.setQueryData(CANDIDATE_ME_KEY, updated);
      if (userId) await clearDraft(userId);
      router.replace('/cv-preview');
    } catch (e) {
      showError(failureText(e, 'Failed to save profile'));
    } finally {
      setSaving(false);
    }
  }

  const meta = STEPS[step]!;
  const progress = Math.round(((step + 1) / STEPS.length) * 100);
  const readiness = useMemo(() => builderReadiness(draft), [draft]);
  return (
    // R3 #4: the sticky bar pads the bottom inset itself (like JobDetails / ApplyFrame), so the screen takes only the top.
    <Screen testID="builder.screen" edges={['top']} padded={false}>
      <ScrollView
        ref={scrollRef}
        testID="builder.screen.scroll"
        onScroll={(e) => {
          offset.current = e.nativeEvent.contentOffset.y;
        }}
        scrollEventThrottle={16}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
      >
        <BuilderOverview
          readiness={readiness}
          steps={STEPS}
          step={step}
          onOpenStep={(i) => {
            // Website: any step opens from the list; Continue and the final save still check the steps.
            setError(undefined);
            if (i !== step) goTo(i);
          }}
        />
        <View style={styles.header}>
          <View style={styles.progressRow}>
            <AppText testID="builder.progress" variant="secondary" color="mutedForeground" tabular>
              {`Step ${step + 1} of ${STEPS.length}`}
            </AppText>
            {meta.optional ? (
              <Pill testID="builder.optional" label="Optional Section" tone="neutral" />
            ) : null}
          </View>
          {applyJob ? (
            // Website apply bar: "Applying to" with role · hospital.
            <View testID="builder.applyingTo">
              <AppText variant="caption" color="mutedForeground">
                Applying to
              </AppText>
              <AppText variant="secondary" weight="semibold" numberOfLines={2}>
                {`${applyJob.role} · ${applyJob.hospital}`}
              </AppText>
            </View>
          ) : null}
          <View
            style={styles.bar}
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel={`Step ${step + 1} of ${STEPS.length}`}
            accessibilityValue={{ min: 0, max: 100, now: progress }}
          >
            <View style={[styles.barFill, { width: `${progress}%` }]} />
          </View>
          <AppText variant="title" accessibilityRole="header">
            {meta.label}
          </AppText>
          <AppText variant="secondary" color="mutedForeground">
            {meta.description}
          </AppText>
          {meta.optional ? (
            <AppText testID="builder.optionalNote" variant="secondary" weight="medium">
              You can skip this step and continue if not applicable.
            </AppText>
          ) : null}
          {applyJob && step === VAULT_STEP ? (
            <AppText testID="builder.applyNote" variant="caption" color="mutedForeground">
              Documents uploaded here are attached only to this job application. Your saved CV profile keeps the
              document readiness checklist.
            </AppText>
          ) : null}
        </View>

        {step === LAST_STEP && applyJob && fields.length > 0 ? (
          // Website: the job's questions open the Review step in apply mode.
          <View
            onLayout={(e) => {
              questionsY.current = e.nativeEvent.layout.y;
            }}
          >
            <JobQuestionsForm
              testID="builder.questions"
              title="Answer these job-specific questions"
              fields={fields}
              values={answers}
              onChange={(next) => {
                setAnswers(next);
                setProblem(undefined);
              }}
              disabled={saving}
              problem={problem}
            />
          </View>
        ) : null}

        {step === LAST_STEP ? (
          // Website CvMiniPreview (sidebar): the CV this form makes, in small.
          <CvMiniPreview testID="builder.cvPreview" profile={profileFromDraft(draft, {})} />
        ) : null}

        {step === LAST_STEP ? (
          <Review
            draft={draft}
            apply={
              applyJob
                ? {
                    // Website: the form's documents (saved ones until a pick replaces them).
                    attachment: pending[0]?.name ?? saved.map((d) => d.name).join(', '),
                    answers: fields.map((f) => [f.id, f.label, formatAnswer(answers[f.id])] as const),
                  }
                : undefined
            }
          />
        ) : (
          stepBlocks(step, draft).map((block, i) => (
            <BlockView key={`${step}.${i}`} block={block} draft={draft} set={set} />
          ))
        )}

        {step === VAULT_STEP ? (
          <VaultSection
            // Apply mode (website FileUploadZone multiple={false}): one file, and a pick replaces the list.
            title={applyJob ? 'Attach a CV or supporting document for this job' : undefined}
            saved={applyJob && pending.length > 0 ? [] : [...saved, ...uploaded]}
            waiting={pending}
            userId={applyJob ? undefined : userId}
            onPicked={(files) => {
              const next = applyJob ? files.slice(0, 1) : [...pending, ...files];
              setPending(next);
              void keep({ pending: next });
            }}
            onRemoveWaiting={(i) => {
              const next = pending.filter((_, n) => n !== i);
              setPending(next);
              void keep({ pending: next });
            }}
          />
        ) : null}

        {error ? <FormErrorBox testID="builder.error" message={error} /> : null}
      </ScrollView>

      <StickyActionBar testID="builder.bar">
        {step > 0 ? (
          <Button
            testID="builder.back"
            label="Back"
            variant="secondary"
            disabled={saving}
            onPress={() => {
              setError(undefined);
              goTo(step - 1);
            }}
          />
        ) : null}
        {step < LAST_STEP ? (
          <Button testID="builder.next" label="Continue" onPress={onNext} />
        ) : (
          <Button
            testID="builder.submit"
            label={applyJob ? (saving ? 'Submitting...' : 'Submit application') : 'Save profile'}
            accessibilityLabel={applyJob ? 'Submit application' : undefined}
            // Apply mode buzzes itself, only once the answers are accepted (an error buzzes "error").
            haptic={applyJob ? undefined : 'medium'}
            loading={applyJob ? undefined : saving}
            progress={applyJob && saving && !submitted ? 'indeterminate' : undefined}
            success={submitted}
            disabled={submitted}
            onPress={() => void onSubmit()}
          />
        )}
      </StickyActionBar>
    </Screen>
  );
}

function BlockView({
  block,
  draft,
  set,
}: {
  block: Block;
  draft: Draft;
  set: (key: string, value: unknown) => void;
}) {
  const toast = useToast();
  const values = draft as unknown as Row;
  if (block.type === 'range') {
    return (
      <SalaryRange
        testID={`builder.field.${block.key}`}
        minTestID={`builder.field.${block.minKey}`}
        maxTestID={`builder.field.${block.maxKey}`}
        label={block.label}
        name={block.name}
        required={block.required}
        min={draft[block.minKey]}
        max={draft[block.maxKey]}
        cap={block.cap}
        onChange={(min, max) => {
          set(block.minKey, min);
          set(block.maxKey, max);
        }}
      />
    );
  }
  if (block.type === 'fields') {
    return (
      <View style={styles.fields}>
        {block.fields.map((f) => (
          <FormField
            key={f.key}
            testID={`builder.field.${f.key}`}
            spec={f}
            value={values[f.key]}
            onChange={(v) => set(f.key, v)}
          />
        ))}
      </View>
    );
  }
  const items = (values[block.key] as Row[]) ?? [];
  const update = (i: number, spec: FieldSpec, raw: unknown) => {
    let value = raw;
    // Website step 4: one degree per row; a typed comma is taken out with a message.
    if (spec.noCommas && typeof raw === 'string' && raw.includes(',')) {
      toast.show(spec.noCommas, { variant: 'error' });
      value = raw.replace(/,/g, '');
    }
    const key = spec.key;
    set(
      block.key,
      items.map((item, n) => (n === i ? { ...item, [key]: value } : item)),
    );
  };
  return (
    <View style={styles.fields}>
      {items.map((item, i) => (
        <View key={i} style={styles.card}>
          <View style={styles.cardHeader}>
            <AppText variant="rowTitle" style={styles.flex}>{`${block.itemLabel} ${i + 1}`}</AppText>
            <Button
              testID={`builder.${block.key}.${i}.remove`}
              label="Remove"
              accessibilityLabel={`Remove ${block.itemLabel} ${i + 1}`}
              variant="destructiveText"
              size="sm"
              fullWidth={false}
              icon={TRASH}
              onPress={() =>
                set(
                  block.key,
                  items.filter((_, n) => n !== i),
                )
              }
            />
          </View>
          {block.fields(item).map((f: FieldSpec) => (
            <FormField
              key={f.key}
              testID={`builder.${block.key}.${i}.${f.key}`}
              spec={f}
              value={item[f.key]}
              onChange={(v) => update(i, f, v)}
            />
          ))}
        </View>
      ))}
      <Button
        testID={`builder.${block.key}.add`}
        label={block.addLabel}
        variant="secondary"
        size="md"
        icon={PLUS}
        onPress={() => set(block.key, [...items, block.empty()])}
      />
    </View>
  );
}

type ApplyReview = {
  /** The job attachment's name(s), or '' for none. */
  attachment: string;
  /** Each question: id, label, the answer as shown. */
  answers: (readonly [string, string, string])[];
};

function Review({ draft, apply }: { draft: Draft; apply?: ApplyReview }) {
  const rows: [string, string, string][] = [
    ['name', 'Name', draft.fullName],
    [
      'role',
      'Role',
      [draft.grade, draft.specialty, `${draft.yearsExperience} yrs`].filter(Boolean).join(' · '),
    ],
    [
      'registration',
      'Registration',
      draft.registrationNumber
        ? `${draft.registrationNumber} (${draft.registrationCouncil || 'Council not set'}) · ${draft.licenseStatus}`
        : '',
    ],
    ['qualifications', 'Qualifications', `${draft.qualifications.length} entries`],
    ['experience', 'Experience', `${draft.experience.length} positions`],
    ['procedures', 'Procedures', draft.procedures.map((p) => `${p.name} (${p.count})`).join(', ')],
    [
      'research',
      'Research',
      `${draft.publicationDetails.length + draft.publications.length} publications · ${draft.totalCitations || 0} citations`,
    ],
    ['highlights', 'Highlights', `${draft.professionalHighlights.length} entries`],
    ['salary', 'Salary expectation', `₹${draft.expectedSalaryMin}-${draft.expectedSalaryMax} LPA`],
    ['documents', 'Documents', draft.documentChecklist.join(', ')],
  ];
  if (apply) {
    rows.push(['attachment', 'Job attachment', apply.attachment || 'None']);
    for (const [id, label, value] of apply.answers) rows.push([`answer.${id}`, label, value]);
  }
  return (
    <View style={styles.review}>
      {rows.map(([key, label, value], i) => (
        <Fragment key={key}>
          {i > 0 ? <Separator /> : null}
          <View style={styles.reviewRow}>
            <AppText variant="caption" color="mutedForeground">
              {label}
            </AppText>
            <AppText testID={`builder.review.${key}`}>{value || '—'}</AppText>
          </View>
        </Fragment>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  loading: { gap: spacing['4'] },
  content: { padding: spacing['4'], paddingBottom: spacing['6'], gap: spacing['6'] },
  header: { gap: spacing['2'] },
  progressRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing['2'] },
  fields: { gap: spacing['4'] },
  bar: { height: 4, borderRadius: radius.full, backgroundColor: colors.brandSoft, overflow: 'hidden' },
  barFill: { height: 4, backgroundColor: colors.brand },
  card: {
    gap: spacing['4'],
    padding: spacing['4'],
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.separator,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing['2'] },
  review: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.separator,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  reviewRow: { gap: spacing['0.5'], paddingHorizontal: spacing['4'], paddingVertical: spacing['3'] },
});
