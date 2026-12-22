import * as DocumentPicker from 'expo-document-picker';
import { useFonts } from 'expo-font';
import { fireEvent, screen, waitFor, within } from 'expo-router/testing-library';
import * as WebBrowser from 'expo-web-browser';
import { http, HttpResponse } from 'msw';
import { AccessibilityInfo, StyleSheet } from 'react-native';

import type { CandidateMe } from '@/api/schemas/candidate';
import { useSession } from '@/features/auth/sessionStore';
import { applicantMe } from '@/test/fixtures/applications';
import { candidateUser } from '@/test/fixtures/auth';
import { fakeFiles, resetFakeFiles } from '@/test/fakeFileSystem';
import { API } from '@/test/msw/handlers';
import { installJobsBackend } from '@/test/msw/jobs';
import { server } from '@/test/msw/server';
import { resetAppState, startSignedIn } from '@/test/startSignedIn';
import { installXhrOverFetch } from '@/test/xhrOverFetch';
import { colors, radius, shadows } from '@/theme/tokens';

import { type BuilderDraft, loadDraft, saveDraft } from '../builder/draftStore';
import { draftFromMe } from '../builder/model';

jest.mock('expo-font', () => ({ ...jest.requireActual('expo-font'), useFonts: jest.fn() }));
jest.mock('expo-splash-screen', () => ({
  hideAsync: jest.fn(() => Promise.resolve()),
  preventAutoHideAsync: jest.fn(() => Promise.resolve()),
}));

jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));
jest.mock('expo-web-browser', () => ({
  openBrowserAsync: jest.fn(() => Promise.resolve({ type: 'cancel' })),
}));
jest.mock('expo-file-system', () => jest.requireActual('@/test/fakeFileSystem').fakeFileSystemModule);

const USER = candidateUser.id;

const DOCTOR =
  'Clinical Practitioners & Super Specialists (MBBS/ MD Physician/ MD/MS / DM / MCh / DNB-SS etc)';

// A saved profile that passes every step, so tests can walk through.
const fullProfile = {
  ...applicantMe.profile,
  someOtherKey: 'keep me',
  role: DOCTOR,
  specialty: 'Cardiology',
  state: 'West Bengal',
  registrationCouncil: 'NMC',
  registrationNumber: 'WB/1',
  licenseStatus: 'Active',
  qualifications: [{ degree: 'MBBS', institution: 'CMC', year: '2012' }],
  experience: [
    {
      role: 'Consultant',
      hospital: 'AMRI',
      city: 'Kolkata',
      start: '2020-01-01',
      end: '',
      current: true,
      specialty: 'Cardiology',
      summary: '',
    },
  ],
  clinicalSkills: ['PTCA'],
  summary: 'Consultant cardiologist with seven years of tertiary-care experience.',
};
const meWith = (profile: unknown, over: Record<string, unknown> = {}) => ({
  ...applicantMe,
  profile,
  ...over,
});

let puts: { profile: Record<string, unknown>; supportingDocuments?: unknown[] }[];
function setup(me: unknown = meWith(fullProfile)) {
  puts = [];
  installJobsBackend({ me });
  server.use(
    http.put(`${API}/api/candidates/me`, async ({ request }) => {
      const body = (await request.json()) as {
        profile: Record<string, unknown>;
        supportingDocuments?: unknown[];
      };
      puts.push(body);
      return HttpResponse.json({ ...(me as object), profile: body.profile });
    }),
  );
}
const open = () => startSignedIn('/profile-builder', 'builder.screen');
const next = async () => fireEvent.press(await screen.findByTestId('builder.next'));
/** The phone already holds a draft at this step (index), filled from what the server has. */
const atStep = (step: number, me: unknown = meWith(fullProfile), over: Partial<BuilderDraft> = {}) =>
  saveDraft(USER, { step, draft: draftFromMe(me as CandidateMe), pending: [], uploaded: [], ...over });
const onPhone = () => loadDraft(USER);
const draftFiles = () => [...fakeFiles.keys()].filter((k) => k.includes('profile-drafts'));

let restoreXhr: () => void;
beforeAll(() => {
  restoreXhr = installXhrOverFetch();
});
afterAll(() => restoreXhr());
beforeEach(() => {
  resetAppState();
  resetFakeFiles();
  jest.mocked(useFonts).mockReturnValue([true, null]);
});

describe('Profile builder: first step', () => {
  it('starts at step 1 of 16 with the saved details, and shows the sign-in email and phone read-only', async () => {
    setup();
    await open();
    expect(await screen.findByTestId('builder.progress')).toHaveTextContent('Step 1 of 16');
    expect(screen.getByText('Basic Details')).toBeOnTheScreen();
    expect(screen.getByTestId('builder.field.fullName')).toHaveProp('value', 'Demo Applicant');
    expect(screen.getByTestId('builder.field.email')).toHaveTextContent('applicant@apronhanger.test');
    expect(screen.getByTestId('builder.field.phone')).toHaveTextContent('9876500088');
    expect(screen.queryByTestId('builder.back')).toBeNull();
  });

  // Client review D35 (s80): the locked email and phone look like disabled fields, with one shared helper line.
  it('the sign-in email and phone are disabled-looking fields with one helper line', async () => {
    setup();
    await open();
    // The fields appear once the draft has loaded: wait for the first one (the sync read raced under load).
    await screen.findByTestId('builder.field.email.box');
    for (const key of ['email', 'phone']) {
      expect(StyleSheet.flatten(screen.getByTestId(`builder.field.${key}.box`).props.style)).toMatchObject({
        minHeight: 48,
        borderRadius: radius.md,
        backgroundColor: colors.muted,
      });
    }
    expect(screen.getByTestId('builder.field.phone.hint')).toHaveTextContent(
      'These are your sign-in details. They cannot be changed here.',
    );
    expect(screen.queryByText(/This is your sign-in/)).toBeNull();
  });

  it('shows the website message and saves nothing when the step is not valid', async () => {
    setup();
    await open();
    await fireEvent.changeText(await screen.findByTestId('builder.field.fullName'), '   ');
    await next();
    expect(await screen.findByText('Full name is required')).toBeOnTheScreen();
    expect(puts).toHaveLength(0);
  });

  it('Next keeps the step on the phone only: nothing is sent to the server before the last step (website)', async () => {
    setup();
    await open();
    await fireEvent.changeText(await screen.findByTestId('builder.field.fullName'), 'Dr. New Name');
    await next();
    expect(await screen.findByTestId('builder.progress')).toHaveTextContent('Step 2 of 16');
    await waitFor(async () => expect((await onPhone())?.step).toBe(1));
    expect((await onPhone())?.draft.fullName).toBe('Dr. New Name');
    expect(puts).toHaveLength(0);
  });

  it('Next works without a connection (nothing to send)', async () => {
    setup();
    server.use(http.put(`${API}/api/candidates/me`, () => HttpResponse.error()));
    await open();
    await next();
    expect(await screen.findByTestId('builder.progress')).toHaveTextContent('Step 2 of 16');
    expect(screen.queryByTestId('builder.error')).toBeNull();
  });
});

describe('Profile builder: moving around', () => {
  it('goes back without saving', async () => {
    setup();
    await atStep(2);
    await open();
    expect(await screen.findByTestId('builder.progress')).toHaveTextContent('Step 3 of 16');
    await fireEvent.press(screen.getByTestId('builder.back'));
    expect(await screen.findByTestId('builder.progress')).toHaveTextContent('Step 2 of 16');
    expect(puts).toHaveLength(0);
  });

  it('resumes at the step where the user stopped, with what they typed', async () => {
    setup();
    const draft = { ...draftFromMe(meWith(fullProfile) as CandidateMe), fullName: 'Typed Before' };
    await atStep(0, undefined, { draft });
    await open();
    expect(await screen.findByTestId('builder.field.fullName')).toHaveProp('value', 'Typed Before');
  });

  it('resumes at the saved step', async () => {
    setup();
    await atStep(5);
    await open();
    expect(await screen.findByText('Clinical Skills')).toBeOnTheScreen();
  });

  it('never shows the draft another account left on this phone', async () => {
    setup();
    await saveDraft('another-user', {
      step: 5,
      draft: { ...draftFromMe(meWith(fullProfile) as CandidateMe), fullName: 'Someone Else' },
      pending: [],
      uploaded: [],
    });
    await open();
    expect(await screen.findByTestId('builder.progress')).toHaveTextContent('Step 1 of 16');
    expect(screen.getByTestId('builder.field.fullName')).toHaveProp('value', 'Demo Applicant');
  });

  it('signing out removes the drafts from the phone', async () => {
    setup();
    await atStep(5);
    await open();
    await useSession.getState().signOut('user');
    expect(draftFiles()).toEqual([]);
  });

  it('shows required rules by role: a doctor cannot leave the step without a specialty', async () => {
    const me = meWith({ ...fullProfile, specialty: '' });
    setup(me);
    await atStep(1, me);
    await open();
    await next();
    expect(await screen.findByText('Primary specialty is required')).toBeOnTheScreen();
  });

  it('adds a qualification row and checks it', async () => {
    const me = meWith({ ...fullProfile, qualifications: [] });
    setup(me);
    await atStep(3, me);
    await open();
    await next();
    expect(await screen.findByText('Add at least one qualification')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('builder.qualifications.add'));
    await next();
    expect(await screen.findByText('Qualification 1: degree is required')).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId('builder.qualifications.0.degree'), 'MBBS');
    await fireEvent.changeText(screen.getByTestId('builder.qualifications.0.institution'), 'CMC');
    await fireEvent.changeText(screen.getByTestId('builder.qualifications.0.year'), '2012');
    await next();
    await waitFor(async () => expect((await onPhone())?.step).toBe(4));
    expect((await onPhone())?.draft.qualifications).toEqual([
      { degree: 'MBBS', institution: 'CMC', year: '2012' },
    ]);
  });

  it('removes a row', async () => {
    setup();
    await atStep(3);
    await open();
    await fireEvent.press(await screen.findByTestId('builder.qualifications.0.remove'));
    expect(screen.queryByTestId('builder.qualifications.0.degree')).toBeNull();
  });

  it('adds a chip to a list field', async () => {
    setup();
    await atStep(5);
    await open();
    await fireEvent.changeText(await screen.findByTestId('builder.field.clinicalSkills.input'), 'Echo');
    await fireEvent.press(screen.getByTestId('builder.field.clinicalSkills.add'));
    await next();
    await waitFor(async () => expect((await onPhone())?.step).toBe(6));
    expect((await onPhone())?.draft.clinicalSkills).toEqual(['PTCA', 'Echo']);
  });
});

describe('Profile builder: D32 chrome', () => {
  it('Back and Continue sit in a sticky bar; the first step has only Continue', async () => {
    setup();
    await open();
    expect(await screen.findByTestId('builder.bar')).toBeOnTheScreen();
    expect(screen.getByTestId('builder.next')).toHaveTextContent('Continue'); // website wording (was "Next")
    expect(screen.queryByTestId('builder.back')).toBeNull();
    await next();
    expect(await screen.findByTestId('builder.back')).toHaveTextContent('Back');
  });

  it('R3 #4: the sticky bar owns the bottom inset and the native header the top one (no double insets)', async () => {
    setup();
    await open();
    // Wait for the form: while the profile loads, the loading screen (no sticky bar) keeps its bottom inset.
    expect(await screen.findByTestId('builder.bar')).toBeOnTheScreen();
    expect(screen.getByTestId('builder.screen').props.edges).toMatchObject({
      top: 'off',
      bottom: 'off',
    });
  });

  it('R3 a11y P2-14: a new step is spoken (focus stayed on Continue and the reader said nothing)', async () => {
    setup();
    await open();
    await screen.findByTestId('builder.next');
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    announce.mockClear();
    await next();
    await waitFor(() => expect(announce).toHaveBeenCalledWith(expect.stringMatching(/^Step 2 of 16, /)));
  });

  it('a select with many options is a picker row that opens a bottom panel with search (D36 item 26), not 36 chips', async () => {
    setup();
    await open();
    const state = await screen.findByTestId('builder.field.state');
    expect(state).toHaveTextContent('West Bengal');
    expect(screen.queryByTestId('builder.field.state.option.0')).toBeNull();
    await fireEvent.press(state);
    await fireEvent.changeText(screen.getByTestId('builder.field.state.search'), 'maha');
    await fireEvent.press(within(screen.getByTestId('builder.field.state.sheet')).getByText('Maharashtra'));
    expect(screen.getByTestId('builder.field.state')).toHaveTextContent('Maharashtra');
    expect(screen.queryByTestId('builder.field.state.option.0')).toBeNull();
    await next();
    await waitFor(async () => expect((await onPhone())?.draft.state).toBe('Maharashtra'));
  });

  it('a select with a few options stays a row of chips', async () => {
    setup();
    await atStep(2);
    await open();
    expect(await screen.findByTestId('builder.field.licenseStatus.option.0')).toBeOnTheScreen();
  });

  it('a list item is removed with its chip clear button', async () => {
    setup();
    await atStep(5);
    await open();
    await fireEvent.press(await screen.findByTestId('builder.field.clinicalSkills.item.0.remove'));
    expect(screen.queryByTestId('builder.field.clinicalSkills.item.0')).toBeNull();
  });
});

describe('Profile builder: dates with the app calendar', () => {

  it('a start date is chosen in the picker and kept as YYYY-MM-DD, like the website', async () => {
    setup();
    await atStep(4);
    await open();
    const start = await screen.findByTestId('builder.experience.0.start');
    expect(start).toHaveTextContent('1 Jan 2020');
    await fireEvent.press(start);
    // 9 Apr 2019: the year picker, then April, then the day.
    await fireEvent.press(screen.getByTestId('calendar.title'));
    await fireEvent.press(screen.getByTestId('calendar.year.2019'));
    await fireEvent.press(screen.getByTestId('calendar.next'));
    await fireEvent.press(screen.getByTestId('calendar.next'));
    await fireEvent.press(screen.getByTestId('calendar.next'));
    await fireEvent.press(screen.getByTestId('calendar.day.2019-04-09'));
    await fireEvent.press(screen.getByTestId('builder.experience.0.start.done'));
    expect(screen.getByTestId('builder.experience.0.start')).toHaveTextContent('9 Apr 2019');
    await waitFor(() => expect(screen.queryByTestId('calendar.sheet')).toBeNull());
    await next();
    await waitFor(async () => expect((await onPhone())?.step).toBe(5));
    expect((await onPhone())?.draft.experience[0]?.start).toBe('2019-04-09');
  });

  it('no date is typed any more: the renewal date is a picker that can be cleared', async () => {
    setup();
    await atStep(2, undefined, {
      draft: { ...draftFromMe(meWith(fullProfile) as CandidateMe), revalidationDate: '2027-01-31' },
    });
    await open();
    const field = await screen.findByTestId('builder.field.revalidationDate');
    expect(field).toHaveTextContent('31 Jan 2027');
    expect(screen.queryByPlaceholderText('YYYY-MM-DD')).toBeNull();
    await fireEvent.press(screen.getByTestId('builder.field.revalidationDate.clear'));
    await waitFor(() =>
      expect(screen.getByTestId('builder.field.revalidationDate')).toHaveTextContent('Select date'),
    );
  });
});

describe('Profile builder: review', () => {
  it('shows a summary and saves the whole profile once, then opens the CV preview (website) and forgets the draft', async () => {
    const me = meWith({ ...fullProfile, phone: '9222222222', email: 'other@x.test' });
    setup(me);
    await atStep(15, me, { draft: { ...draftFromMe(me as CandidateMe), fullName: 'Dr. New Name' } });
    await open();
    expect(await screen.findByTestId('builder.progress')).toHaveTextContent('Step 16 of 16');
    expect(screen.getByTestId('builder.review.name')).toHaveTextContent('Dr. New Name');
    await fireEvent.press(screen.getByTestId('builder.submit'));
    await waitFor(() => expect(puts).toHaveLength(1));
    const sent = puts[0]!.profile;
    expect(sent.name).toBe('Dr. New Name');
    // B8: the sign-in phone and email, never the ones inside the old profile.
    expect(sent.phone).toBe('9876500088');
    expect(sent.email).toBe('applicant@apronhanger.test');
    expect(sent.someOtherKey).toBe('keep me');
    expect(await screen.findByTestId('cv.screen')).toBeOnTheScreen();
    expect(await onPhone()).toBeNull();
  });

  it('keeps the draft and says so when the final save fails', async () => {
    setup();
    server.use(
      http.put(`${API}/api/candidates/me`, () => HttpResponse.json({ error: 'x' }, { status: 500 })),
    );
    await atStep(15);
    await open();
    await fireEvent.press(await screen.findByTestId('builder.submit'));
    expect(await screen.findByTestId('builder.error')).toHaveTextContent('Failed to save profile');
    expect(screen.getByTestId('builder.progress')).toHaveTextContent('Step 16 of 16');
    expect(await onPhone()).not.toBeNull();
  });

  it('sends the user back to the first step that is not valid', async () => {
    const me = meWith({ ...fullProfile, clinicalSkills: [] });
    setup(me);
    await atStep(15, me);
    await open();
    await fireEvent.press(await screen.findByTestId('builder.submit'));
    expect(await screen.findByText('Add at least one clinical skill')).toBeOnTheScreen();
    expect(screen.getByTestId('builder.progress')).toHaveTextContent('Step 6 of 16');
    expect(puts).toHaveLength(0);
  });
});

describe('Profile builder: no profile yet', () => {
  it('starts empty with the account name, email and phone', async () => {
    setup(meWith(null, { cvSource: null }));
    await open();
    expect(await screen.findByTestId('builder.field.fullName')).toHaveProp('value', 'Demo Applicant');
    expect(screen.getByTestId('builder.field.email')).toHaveTextContent('applicant@apronhanger.test');
  });
});

describe('Profile builder: things the server would otherwise overwrite', () => {
  it('sends the current picture from the account, not a stale one inside the profile JSON', async () => {
    const me = meWith(
      { ...fullProfile, avatarUrl: 'https://old.example/a.jpg' },
      { avatarUrl: 'https://new.example/b.jpg', avatarCloudinaryId: 'new-id' },
    );
    setup(me);
    await atStep(15, me);
    await open();
    await fireEvent.press(await screen.findByTestId('builder.submit'));
    await waitFor(() => expect(puts).toHaveLength(1));
    expect(puts[0]!.profile.avatarUrl).toBe('https://new.example/b.jpg');
    expect(puts[0]!.profile.avatarCloudinaryId).toBe('new-id');
  });
});

describe('Profile builder: document vault', () => {
  const existing = {
    name: 'licence.pdf',
    url: 'https://res.example/licence.pdf',
    publicId: 'docs/1',
    mime: 'application/pdf',
  };
  const uploadedNew = {
    name: 'new.pdf',
    url: 'https://res.example/new.pdf',
    publicId: 'docs/2',
    mime: 'application/pdf',
  };
  const pickPdf = (name: string, size = 1000) => {
    fakeFiles.set(`file:///cache/${name}`, 'pdf-bytes');
    jest.mocked(DocumentPicker.getDocumentAsync).mockResolvedValueOnce({
      canceled: false,
      assets: [{ uri: `file:///cache/${name}`, name, size, mimeType: 'application/pdf' }],
    } as never);
  };
  let uploads: number;
  const withUpload = () => {
    uploads = 0;
    server.use(
      http.post(`${API}/api/upload/documents`, () => {
        uploads += 1;
        return HttpResponse.json([uploadedNew]);
      }),
    );
  };
  const VAULT = 14;

  it('lists the files already saved', async () => {
    setup(meWith(fullProfile, { supportingDocuments: [existing] }));
    await atStep(VAULT);
    await open();
    expect(await screen.findByTestId('builder.vault.0')).toHaveTextContent('licence.pdf');
    // D32 R2 (issue 13): the file list is the one card style (white, radius 12, soft shadow, no hairline border).
    const style = StyleSheet.flatten(screen.getByTestId('builder.vault.list').props.style);
    expect(style).toMatchObject({
      backgroundColor: colors.surface,
      borderRadius: radius.md,
      boxShadow: shadows.soft,
    });
    expect(style.borderWidth ?? 0).toBe(0);
  });

  it('a picked file waits on the phone: no upload and no save until the last step', async () => {
    setup(meWith(fullProfile, { supportingDocuments: [existing] }));
    withUpload();
    pickPdf('new.pdf');
    await atStep(VAULT);
    await open();
    await fireEvent.press(await screen.findByTestId('builder.vault.add'));
    expect(await screen.findByTestId('builder.vault.1')).toHaveTextContent('new.pdf');
    await waitFor(async () => expect((await onPhone())?.pending).toHaveLength(1));
    expect(uploads).toBe(0);
    expect(puts).toHaveLength(0);
  });

  it('the last step uploads the waiting files, then saves them with the files already there (the server replaces the whole list)', async () => {
    setup(meWith(fullProfile, { supportingDocuments: [existing] }));
    withUpload();
    pickPdf('new.pdf');
    await atStep(VAULT);
    await open();
    await fireEvent.press(await screen.findByTestId('builder.vault.add'));
    await screen.findByTestId('builder.vault.1');
    await next();
    await fireEvent.press(await screen.findByTestId('builder.submit'));
    await waitFor(() => expect(puts).toHaveLength(1));
    expect(uploads).toBe(1);
    expect(puts[0]!.supportingDocuments).toEqual([existing, uploadedNew]);
    expect(await screen.findByTestId('cv.screen')).toBeOnTheScreen();
    expect(draftFiles()).toEqual([]);
  });

  it('a retry after a failed save does not upload the files again', async () => {
    setup(meWith(fullProfile, { supportingDocuments: [existing] }));
    withUpload();
    let failPut = true;
    server.use(
      http.put(`${API}/api/candidates/me`, async ({ request }) => {
        if (failPut) return HttpResponse.json({ error: 'x' }, { status: 500 });
        const body = (await request.json()) as {
          profile: Record<string, unknown>;
          supportingDocuments?: unknown[];
        };
        puts.push(body);
        return HttpResponse.json({ ...meWith(fullProfile), profile: body.profile });
      }),
    );
    pickPdf('new.pdf');
    await atStep(VAULT);
    await open();
    await fireEvent.press(await screen.findByTestId('builder.vault.add'));
    await screen.findByTestId('builder.vault.1');
    await next();
    await fireEvent.press(await screen.findByTestId('builder.submit'));
    expect(await screen.findByTestId('builder.error')).toHaveTextContent('Failed to save profile');
    expect(uploads).toBe(1);
    // What was uploaded is remembered on the phone, so even a restart does not upload it twice.
    expect((await onPhone())?.uploaded).toEqual([uploadedNew]);
    expect((await onPhone())?.pending).toEqual([]);

    failPut = false;
    await fireEvent.press(screen.getByTestId('builder.submit'));
    await waitFor(() => expect(puts).toHaveLength(1));
    expect(uploads).toBe(1);
    expect(puts[0]!.supportingDocuments).toEqual([existing, uploadedNew]);
  });

  it('a failed upload is not fatal (website): it warns and still saves the profile without the attachments', async () => {
    setup(meWith(fullProfile, { supportingDocuments: [existing] }));
    server.use(
      http.post(`${API}/api/upload/documents`, () => HttpResponse.json({ error: 'x' }, { status: 500 })),
    );
    pickPdf('new.pdf');
    await atStep(VAULT);
    await open();
    await fireEvent.press(await screen.findByTestId('builder.vault.add'));
    await screen.findByTestId('builder.vault.1');
    await next();
    await fireEvent.press(await screen.findByTestId('builder.submit'));
    expect(
      await screen.findByText(
        'Could not upload documents to cloud — profile will be saved without the attachments.',
      ),
    ).toBeOnTheScreen();
    await waitFor(() => expect(puts).toHaveLength(1));
    expect(puts[0]!.supportingDocuments).toEqual([existing]);
    expect(await screen.findByTestId('cv.screen')).toBeOnTheScreen();
    expect(await onPhone()).toBeNull();
  });

  it('M12: the website title and the "Browse files" button', async () => {
    setup();
    await atStep(VAULT);
    await open();
    expect(
      await screen.findByText('Optional: keep supporting files ready for applications'),
    ).toBeOnTheScreen();
    expect(screen.getByTestId('builder.vault.add')).toHaveTextContent('Browse files');
  });

  it('a saved file opens in the in-app browser (website "Open")', async () => {
    setup(meWith(fullProfile, { supportingDocuments: [existing] }));
    await atStep(VAULT);
    await open();
    await fireEvent.press(await screen.findByTestId('builder.vault.0.open'));
    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith('https://res.example/licence.pdf');
  });

  it('a picked file can be removed before the save (website FileUploadZone)', async () => {
    setup(meWith(fullProfile, { supportingDocuments: [existing] }));
    withUpload();
    pickPdf('new.pdf');
    await atStep(VAULT);
    await open();
    await fireEvent.press(await screen.findByTestId('builder.vault.add'));
    await screen.findByTestId('builder.vault.1');
    // A file waiting for the save has nothing to open yet.
    expect(screen.queryByTestId('builder.vault.1.open')).toBeNull();
    expect(screen.getByTestId('builder.vault.1.remove')).toHaveProp('accessibilityLabel', 'Remove new.pdf');
    await fireEvent.press(screen.getByTestId('builder.vault.1.remove'));
    expect(screen.queryByTestId('builder.vault.1')).toBeNull();
    await waitFor(async () => expect((await onPhone())?.pending).toEqual([]));
    await next();
    await fireEvent.press(await screen.findByTestId('builder.submit'));
    await waitFor(() => expect(puts).toHaveLength(1));
    expect(uploads).toBe(0);
    expect(puts[0]!.supportingDocuments).toEqual([existing]);
  });

  it('a saved file can be opened but not removed (website: Remove is for files picked now; the server keeps saved ones)', async () => {
    setup(meWith(fullProfile, { supportingDocuments: [existing] }));
    await atStep(VAULT);
    await open();
    expect(await screen.findByTestId('builder.vault.0.open')).toBeOnTheScreen();
    expect(screen.queryByTestId('builder.vault.0.remove')).toBeNull();
  });

  it('refuses a file over 5 MB when it is picked', async () => {
    setup();
    pickPdf('big.pdf', 6 * 1024 * 1024);
    await atStep(VAULT);
    await open();
    await fireEvent.press(await screen.findByTestId('builder.vault.add'));
    expect(await screen.findByTestId('builder.vault.error')).toHaveTextContent('File must be under 5MB');
    expect(screen.queryByTestId('builder.vault.0')).toBeNull();
  });
});

describe('Profile builder: website details', () => {
  it('opens at the step a Profile section asks for', async () => {
    setup();
    await startSignedIn('/profile-builder?step=9', 'builder.screen');
    expect(await screen.findByTestId('builder.progress')).toHaveTextContent('Step 10 of 16');
  });

  it('M6: an optional step shows the "Optional Section" badge and the skip note; a required one does not', async () => {
    setup();
    await atStep(6);
    await open();
    expect(await screen.findByTestId('builder.optional')).toHaveTextContent('Optional Section');
    expect(screen.getByTestId('builder.optionalNote')).toHaveTextContent(
      'You can skip this step and continue if not applicable.',
    );
    await fireEvent.press(screen.getByTestId('builder.back'));
    await screen.findByText('Step 6 of 16');
    expect(screen.queryByTestId('builder.optional')).toBeNull();
    expect(screen.queryByTestId('builder.optionalNote')).toBeNull();
  });

  it('M9: a comma is taken out of the degree with the website message (one degree per row)', async () => {
    setup();
    await atStep(3);
    await open();
    await fireEvent.changeText(await screen.findByTestId('builder.qualifications.0.degree'), 'MBBS, MD');
    expect(screen.getByTestId('builder.qualifications.0.degree')).toHaveProp('value', 'MBBS MD');
    expect(
      await screen.findByText("Please add one degree per row using the 'Add qualification' button"),
    ).toBeOnTheScreen();
  });

  it('step 5: "Add clinical experience" adds a row with the primary specialty filled in (website)', async () => {
    setup();
    await atStep(4);
    await open();
    expect(await screen.findByTestId('builder.experience.add')).toHaveTextContent('Add clinical experience');
    await fireEvent.press(screen.getByTestId('builder.experience.add'));
    expect(screen.getByTestId('builder.experience.1.specialty')).toHaveProp('value', 'Cardiology');
  });

  it('step 7: the procedure placeholder follows the role, like the website', async () => {
    setup();
    await atStep(6);
    await open();
    await fireEvent.press(await screen.findByTestId('builder.procedures.add'));
    expect(screen.getByTestId('builder.procedures.0.name')).toHaveProp(
      'placeholder',
      'e.g. Coronary Angiography',
    );
  });

  it('M11: step 12 shows the live expected range with a required mark and caps the salary at 120 LPA', async () => {
    const me = meWith({ ...fullProfile, expectedSalaryMin: 10, expectedSalaryMax: 20 });
    setup(me);
    await atStep(11, me);
    await open();
    const label = await screen.findByTestId('builder.field.expectedSalary.label');
    expect(label).toHaveTextContent(/^Expected salary range: ₹10-20 LPA/);
    expect(screen.getByTestId('builder.field.expectedSalary.label.required')).toBeOnTheScreen();
    expect(screen.getByTestId('builder.field.currentSalary.label')).toHaveTextContent(
      /^Current salary range: ₹0-0 LPA$/,
    );
    await fireEvent.changeText(screen.getByTestId('builder.field.expectedSalaryMax'), '500');
    expect(screen.getByTestId('builder.field.expectedSalaryMax')).toHaveProp('value', '120');
    expect(screen.getByTestId('builder.field.expectedSalary.label')).toHaveTextContent(
      /^Expected salary range: ₹10-120 LPA/,
    );
  });

  it('M10: the review lines read like the website', async () => {
    const me = meWith({
      ...fullProfile,
      grade: 'Consultant',
      yearsExperience: 7,
      procedures: [
        { name: 'PCI', count: 120 },
        { name: 'Echo', count: 300 },
      ],
      publications: ['Old note'],
      publicationDetails: [
        { title: 'Trial', authors: 'Sen A', journal: 'JAPI', year: '2020', doi: '', citations: 3 },
      ],
      totalCitations: '42',
    });
    setup(me);
    await atStep(15, me);
    await open();
    expect(await screen.findByTestId('builder.review.role')).toHaveTextContent(
      'Consultant · Cardiology · 7 yrs',
    );
    expect(screen.getByTestId('builder.review.registration')).toHaveTextContent('WB/1 (NMC) · Active');
    expect(screen.getByTestId('builder.review.procedures')).toHaveTextContent('PCI (120), Echo (300)');
    // draftFromMe keeps the saved citation strings and the details separately, as the website's form does.
    expect(screen.getByTestId('builder.review.research')).toHaveTextContent('2 publications · 42 citations');
  });

  it('M10: a registration without a council says "Council not set"', async () => {
    const me = meWith({ ...fullProfile, registrationCouncil: '' });
    setup(me);
    await atStep(15, me);
    await open();
    expect(await screen.findByTestId('builder.review.registration')).toHaveTextContent(
      'WB/1 (Council not set) · Active',
    );
  });
});

// Website ProfileFormWizard sidebar: "Application readiness" (computeDoctorReadiness), the step list and the mini CV
// preview. On the phone the readiness and the steps sit in one card at the top that opens; the preview is on Review.
describe('Profile builder: readiness, steps and CV preview', () => {
  const openSteps = async () => fireEvent.press(await screen.findByTestId('builder.overview.toggle'));

  // Client review D35 (s80): the same number as the Profile tab (profileStrength), shown once, in the ring.
  // fullProfile: 12 of the 17 completeness checks (no grade, procedures, certifications, research, documents) = 71%,
  // 5 of the 13 checklist items open.
  it('shows the readiness of what is typed, once (in the ring), with what is left', async () => {
    setup();
    await open();
    expect(
      await screen.findByTestId('builder.readiness.ring', { includeHiddenElements: true }),
    ).toHaveTextContent('71%');
    expect(screen.getByTestId('builder.readiness.score')).toHaveTextContent('5 items to finish');
    expect(screen.queryByText(/% ready/)).toBeNull();
  });

  it('the card opens on the website "Next best fixes" and the 16 steps, and closes again', async () => {
    setup();
    await open();
    expect(screen.queryByTestId('builder.steps.0')).toBeNull();
    await openSteps();
    expect(screen.getByTestId('builder.overview.toggle')).toHaveProp(
      'accessibilityState',
      expect.objectContaining({ expanded: true }),
    );
    expect(screen.getByText('Next best fixes')).toBeOnTheScreen();
    expect(screen.getByTestId('builder.readiness.fix.0')).toHaveTextContent('Add your specialty and grade');
    expect(screen.getByTestId('builder.readiness.fix.1')).toHaveTextContent('Add a procedure');
    expect(screen.getByTestId('builder.readiness.fix.2')).toHaveTextContent('Add a publication');
    expect(screen.getByTestId('builder.steps.15')).toHaveTextContent(/Review & Submit/);
    await openSteps();
    expect(screen.queryByTestId('builder.steps.0')).toBeNull();
  });

  it('each step says done, current or optional, like the website list', async () => {
    setup();
    await atStep(2);
    await open();
    await openSteps();
    expect(screen.getByTestId('builder.steps.0')).toHaveProp('accessibilityLabel', 'Step 1, Basic Details, done');
    expect(screen.getByTestId('builder.steps.2')).toHaveProp(
      'accessibilityLabel',
      'Step 3, Registration & Compliance, current',
    );
    expect(screen.getByTestId('builder.steps.2')).toHaveProp(
      'accessibilityState',
      expect.objectContaining({ selected: true }),
    );
    expect(screen.getByTestId('builder.steps.6')).toHaveProp('accessibilityLabel', 'Step 7, Procedures, optional');
    expect(screen.getByTestId('builder.steps.6')).toHaveTextContent(/Optional/);
    expect(screen.getByTestId('builder.steps.0.done')).toBeOnTheScreen();
    expect(screen.queryByTestId('builder.steps.2.done')).toBeNull();
  });

  it('a step opens straight away, also past a step that is not valid yet (website); the save still checks them all', async () => {
    const me = meWith({ ...fullProfile, clinicalSkills: [] });
    setup(me);
    await atStep(0, me);
    await open();
    await openSteps();
    await fireEvent.press(screen.getByTestId('builder.steps.15'));
    expect(await screen.findByTestId('builder.progress')).toHaveTextContent('Step 16 of 16');
    expect(screen.queryByTestId('builder.steps.0')).toBeNull(); // the card closes on a jump
    await waitFor(async () => expect((await onPhone())?.step).toBe(15));
    expect(puts).toHaveLength(0);
    await fireEvent.press(screen.getByTestId('builder.submit'));
    expect(await screen.findByText('Add at least one clinical skill')).toBeOnTheScreen();
    expect(screen.getByTestId('builder.progress')).toHaveTextContent('Step 6 of 16');
  });

  it('a jump clears the message of the step the user left', async () => {
    setup();
    await open();
    await fireEvent.changeText(await screen.findByTestId('builder.field.fullName'), '');
    await next();
    expect(await screen.findByTestId('builder.error')).toBeOnTheScreen();
    await openSteps();
    await fireEvent.press(screen.getByTestId('builder.steps.4'));
    expect(await screen.findByTestId('builder.progress')).toHaveTextContent('Step 5 of 16');
    expect(screen.queryByTestId('builder.error')).toBeNull();
  });

  it('Review shows the mini CV preview of the form (website CvMiniPreview)', async () => {
    const me = meWith({ ...fullProfile, clinicalSkills: ['PTCA', 'Echo', 'TEE', 'Holter'] });
    setup(me);
    await atStep(15, me);
    await open();
    expect(await screen.findByTestId('builder.cvPreview.name')).toHaveTextContent('Demo Applicant');
    expect(screen.getByTestId('builder.cvPreview.headline')).toHaveTextContent('Cardiology · 6 years experience');
    expect(screen.getByTestId('builder.cvPreview.experience.0')).toHaveTextContent(/Consultant.*AMRI/);
    expect(screen.getByTestId('builder.cvPreview.skill.2')).toHaveTextContent('TEE');
    expect(screen.queryByTestId('builder.cvPreview.skill.3')).toBeNull(); // the website shows three
  });

  it('no CV preview before the Review step', async () => {
    setup();
    await open();
    await screen.findByTestId('builder.progress');
    expect(screen.queryByTestId('builder.cvPreview')).toBeNull();
  });

  it('step 6: a tapped suggestion is added to the clinical skills (website suggestions for doctors)', async () => {
    setup();
    await atStep(5);
    await open();
    expect(await screen.findByTestId('builder.field.clinicalSkills.suggest.0')).toHaveTextContent('OPD Management');
    await fireEvent.press(screen.getByTestId('builder.field.clinicalSkills.suggest.0'));
    expect(screen.getByTestId('builder.field.clinicalSkills.item.1')).toHaveTextContent('OPD Management');
    expect(screen.getByTestId('builder.field.clinicalSkills.suggest.0')).toHaveTextContent('ICU Care');
    await next();
    await waitFor(async () => expect((await onPhone())?.step).toBe(6));
    expect((await onPhone())?.draft.clinicalSkills).toEqual(['PTCA', 'OPD Management']);
  });
});
