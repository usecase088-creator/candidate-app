import { useFonts } from 'expo-font';
import * as Sharing from 'expo-sharing';
import * as WebBrowser from 'expo-web-browser';
import { fireEvent, screen, waitFor, within } from 'expo-router/testing-library';
import { AccessibilityInfo, StyleSheet } from 'react-native';

import { applicantMe } from '@/test/fixtures/applications';
import { installJobsBackend } from '@/test/msw/jobs';
import { resetAppState, startSignedIn } from '@/test/startSignedIn';
import { colors, fontSizes, shadows } from '@/theme/tokens';

jest.mock('expo-font', () => ({ ...jest.requireActual('expo-font'), useFonts: jest.fn() }));
jest.mock('expo-splash-screen', () => ({
  hideAsync: jest.fn(() => Promise.resolve()),
  preventAutoHideAsync: jest.fn(() => Promise.resolve()),
}));
jest.mock('expo-print', () => ({
  printToFileAsync: jest.fn(() => Promise.resolve({ uri: 'file:///cache/p.pdf', numberOfPages: 1 })),
}));
jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(() => Promise.resolve(true)),
  shareAsync: jest.fn(() => Promise.resolve()),
}));
jest.mock('expo-web-browser', () => ({
  openBrowserAsync: jest.fn(() => Promise.resolve({ type: 'cancel' })),
}));
jest.mock('expo-file-system', () => ({
  File: class {
    uri: string;
    constructor(...p: (string | { uri: string })[]) {
      this.uri = p.map((x) => (typeof x === 'string' ? x : x.uri)).join('/');
    }
    move() {}
    delete() {}
  },
  Paths: { cache: { uri: 'file:///cache' } },
  Directory: class {},
}));

const full = {
  ...applicantMe,
  profile: {
    ...applicantMe.profile,
    experience: [
      { role: 'Consultant', hospital: 'AMRI', city: 'Kolkata', start: '2021-08-01', end: '', current: true },
    ],
    qualifications: [{ degree: 'MBBS', institution: 'CMC', year: '2012' }],
    clinicalSkills: ['PTCA'],
  },
};
const cvOnly = {
  ...applicantMe,
  profile: null,
  cvSource: 'upload',
  uploadedCvName: 'my-cv.pdf',
  cvUrl: 'https://res.example/my-cv.pdf',
};
const nothing = { ...applicantMe, profile: null, cvSource: null };

beforeEach(() => {
  resetAppState();
  jest.mocked(useFonts).mockReturnValue([true, null]);
  jest.mocked(Sharing.shareAsync).mockClear();
  jest.mocked(WebBrowser.openBrowserAsync).mockClear();
});
const open = () => startSignedIn('/cv-preview', 'cv.screen');

describe('CV preview', () => {
  it('shows the generated CV: name, experience, education', async () => {
    installJobsBackend({ me: full });
    await open();
    expect(await screen.findByTestId('cv.name')).toHaveTextContent('Demo Applicant');
    expect(screen.getByText('Clinical Experience')).toBeOnTheScreen();
    expect(screen.getByText('Consultant')).toBeOnTheScreen();
    expect(screen.getByText('Education')).toBeOnTheScreen();
  });

  it('downloads the CV as a PDF through the share sheet', async () => {
    installJobsBackend({ me: full });
    await open();
    await fireEvent.press(await screen.findByTestId('cv.pdf'));
    await waitFor(() => expect(Sharing.shareAsync).toHaveBeenCalled());
  });

  it('says so when the PDF cannot be made', async () => {
    installJobsBackend({ me: full });
    jest.mocked(Sharing.isAvailableAsync).mockResolvedValueOnce(false);
    await open();
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    announce.mockClear();
    await fireEvent.press(await screen.findByTestId('cv.pdf'));
    expect(await screen.findByTestId('cv.error')).toBeOnTheScreen();
    // R3 a11y P1-1: spoken, not only shown.
    expect(announce).toHaveBeenCalled();
  });

  it('has Edit CV, which opens the profile form', async () => {
    installJobsBackend({ me: full });
    await open();
    await fireEvent.press(await screen.findByTestId('cv.edit'));
    expect(await screen.findByTestId('builder.screen')).toBeOnTheScreen();
  });

  it('says "No CV yet" with the way to build one', async () => {
    installJobsBackend({ me: nothing });
    await open();
    expect(await screen.findByText('No CV yet')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('cv.build'));
    expect(await screen.findByTestId('builder.screen')).toBeOnTheScreen();
  });

  it('for an uploaded CV only: names the file and opens it', async () => {
    installJobsBackend({ me: cvOnly });
    await open();
    expect(await screen.findByText("You've uploaded a CV")).toBeOnTheScreen();
    expect(screen.getByText(/my-cv\.pdf/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('cv.document'));
    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith('https://res.example/my-cv.pdf');
  });

  it('D33 #7: Download PDF, Attached Document and Edit CV are compact buttons above the CV', async () => {
    installJobsBackend({ me: { ...full, cvUrl: 'https://res.example/my-cv.pdf' } });
    await open();
    expect(await screen.findByTestId('cv.actions')).toBeOnTheScreen();
    expect(screen.getByTestId('cv.pdf')).toHaveTextContent('Download PDF');
    expect(screen.getByTestId('cv.document')).toHaveTextContent('Attached Document');
    expect(screen.getByTestId('cv.edit')).toHaveTextContent('Edit CV');
    await fireEvent.press(screen.getByTestId('cv.document'));
    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith('https://res.example/my-cv.pdf');
  });

  it('shows what the website CV shows: the Doctor CV badge, credentials, key procedures and research figures', async () => {
    installJobsBackend({
      me: {
        ...full,
        profile: {
          ...full.profile,
          registrationNumber: 'WBMC/2017/45821',
          registrationCouncil: 'West Bengal Medical Council',
          experience: [
            {
              role: 'Consultant',
              hospital: 'AMRI',
              start: '2021-08-01',
              current: true,
              keyProcedures: ['PTCA'],
            },
          ],
          publicationDetails: [{ title: 'Primary PCI outcomes', citations: 18 }],
          hIndex: '6',
        },
      },
    });
    await open();
    expect(await screen.findByText('Doctor CV')).toBeOnTheScreen();
    expect(screen.getByTestId('cv.credential.Registration')).toHaveTextContent(/WBMC\/2017\/45821/);
    expect(screen.getByTestId('cv.key.PTCA')).toBeOnTheScreen();
    expect(screen.getByTestId('cv.stat.h-index')).toHaveTextContent(/^6h-index$/);
  });

  it('a profile from an uploaded CV with no experience or education shows the uploaded CV, like the website', async () => {
    installJobsBackend({
      me: {
        ...full,
        cvSource: 'upload',
        uploadedCvName: 'my-cv.pdf',
        cvUrl: 'https://res.example/my-cv.pdf',
        profile: { ...full.profile, experience: [], qualifications: [] },
      },
    });
    await open();
    expect(await screen.findByText("You've uploaded a CV")).toBeOnTheScreen();
    expect(
      screen.getByText(
        'Your CV document my-cv.pdf has been uploaded and will be sent with your applications.',
      ),
    ).toBeOnTheScreen();
    expect(screen.getByTestId('cv.document')).toHaveTextContent('Download Document');
  });

  it('is reached from the Profile tab', async () => {
    installJobsBackend({ me: full });
    await startSignedIn('/profile', 'profile.screen');
    await fireEvent.press(await screen.findByTestId('profile.cv'));
    expect(await screen.findByTestId('cv.screen')).toBeOnTheScreen();
  });

  describe('D33 #7: it reads as a CV document, not a settings page', () => {
    const doctor = {
      ...full,
      cvUrl: 'https://res.example/my-cv.pdf',
      profile: {
        ...full.profile,
        email: 'ananya@example.test',
        phone: '9830012345',
        state: 'West Bengal',
        registrationNumber: 'WBMC/2017/45821',
        registrationCouncil: 'West Bengal Medical Council',
        licenseStatus: 'Active',
        yearsExperience: 7,
        procedures: [{ name: 'Angiography', count: 850 }],
        experience: [
          {
            role: 'Consultant',
            hospital: 'AMRI',
            city: 'Kolkata',
            start: '2021-08-01',
            current: true,
            summary: 'Leads the cath lab.',
          },
        ],
      },
    };

    it('one sheet: navy gradient header, Doctor CV pill, amber rule, then the white paper', async () => {
      installJobsBackend({ me: doctor });
      await open();
      expect(await screen.findByTestId('cv.sheet')).toBeOnTheScreen();
      expect(screen.getByTestId('cv.header.gradient')).toBeOnTheScreen();
      expect(screen.getByTestId('cv.badge')).toHaveTextContent('Doctor CV');
      expect(screen.getByTestId('cv.header.accent')).toBeOnTheScreen();
      expect(screen.getByTestId('cv.paper')).toBeOnTheScreen();
    });

    it('contact lines carry their icon (e-mail, phone, location)', async () => {
      installJobsBackend({ me: doctor });
      await open();
      expect(await screen.findByTestId('cv.contact.email')).toHaveTextContent('ananya@example.test');
      expect(screen.getByTestId('cv.contact.email.icon')).toBeOnTheScreen();
      expect(screen.getByTestId('cv.contact.phone')).toHaveTextContent('9830012345');
      expect(screen.getByTestId('cv.contact.location')).toHaveTextContent('West Bengal');
    });

    it('registration sits in a dark glass box in the header', async () => {
      installJobsBackend({ me: doctor });
      await open();
      const box = await screen.findByTestId('cv.registration');
      expect(box).toHaveTextContent(/WBMC\/2017\/45821/);
      expect(box).toHaveTextContent(/Active/);
    });

    it('the figures are stat tiles: Experience and Procedure volume', async () => {
      installJobsBackend({ me: doctor });
      await open();
      expect(await screen.findByTestId('cv.metric.Experience')).toHaveTextContent(/7\+ yrs/);
      expect(screen.getByTestId('cv.metric.Procedure volume')).toHaveTextContent(/850\+/);
    });

    // Seen on the phone (2026-12-12): at 412 pt the half-width tile cut the label to "PROCEDURE VOLU…".
    it('a long tile label wraps to a second line instead of being cut', async () => {
      installJobsBackend({ me: doctor });
      await open();
      const tile = within(await screen.findByTestId('cv.metric.Procedure volume'));
      expect(tile.getByText('Procedure volume').props.numberOfLines).toBe(2);
    });

    // Round 2 review: a 2-line label pushed "20+" lower than "6+ yrs" in the next tile.
    it('tile labels are the website 10 pt, and values sit at the bottom so a row lines up', async () => {
      installJobsBackend({ me: doctor });
      await open();
      const tile = await screen.findByTestId('cv.metric.Procedure volume');
      expect(StyleSheet.flatten(within(tile).getByText('Procedure volume').props.style)).toMatchObject({
        fontSize: 10,
      });
      expect(StyleSheet.flatten(tile.props.style)).toMatchObject({ justifyContent: 'space-between' });
    });

    it('section titles are small uppercase tracked headings with a rule, like a printed CV', async () => {
      installJobsBackend({ me: doctor });
      await open();
      const title = await screen.findByTestId('cv.section.experience.title');
      expect(title).toHaveTextContent('Clinical Experience');
      const style = StyleSheet.flatten(title.props.style);
      expect(style.textTransform).toBe('uppercase');
      expect(style.letterSpacing).toBeGreaterThan(0);
      expect(screen.getByTestId('cv.section.experience.rule')).toBeOnTheScreen();
    });

    it('an experience entry: role, organisation · city, dates on the right, description', async () => {
      installJobsBackend({ me: doctor });
      await open();
      const entry = await screen.findByTestId('cv.entry.experience.0');
      expect(entry).toHaveTextContent(/Consultant/);
      expect(screen.getByTestId('cv.entry.experience.0.sub')).toHaveTextContent('AMRI · Kolkata');
      expect(screen.getByTestId('cv.entry.experience.0.dates')).toHaveTextContent(/Aug 2021 - Present/);
      expect(screen.getByTestId('cv.entry.experience.0.body')).toHaveTextContent('Leads the cath lab.');
    });

    // Round 3 review (s71): the dates squeezed the role onto 2 lines; the website shows each job as a bordered card
    // with a shadow and the dates as a small brand-soft pill (CvDocument.tsx:106-120).
    it('an experience entry is a raised card; the dates are a brand-soft pill under the role, not beside it', async () => {
      installJobsBackend({ me: doctor });
      await open();
      const entry = await screen.findByTestId('cv.entry.experience.0');
      expect(StyleSheet.flatten(entry.props.style)).toMatchObject({
        borderWidth: 1,
        borderColor: colors.cardEdge,
        boxShadow: shadows.soft,
      });
      expect(screen.getByTestId('cv.entry.experience.0.accent')).toBeOnTheScreen();
      expect(StyleSheet.flatten(screen.getByTestId('cv.entry.experience.0.datesPill').props.style)).toMatchObject({
        backgroundColor: colors.brandSoft,
        alignSelf: 'flex-start',
      });
      expect(StyleSheet.flatten(screen.getByTestId('cv.entry.experience.0.dates').props.style)).toMatchObject({
        color: colors.brandText,
      });
    });

    it('a publication reads as a reference: authors and journal muted, DOI small', async () => {
      installJobsBackend({
        me: {
          ...doctor,
          profile: {
            ...doctor.profile,
            publicationDetails: [
              { title: 'Primary PCI', authors: 'Sengupta A', journal: 'IHJ', doi: '10.1/x' },
            ],
          },
        },
      });
      await open();
      const sub = await screen.findByTestId('cv.entry.publications.0.sub');
      expect(StyleSheet.flatten(sub.props.style).color).toBe('#596475');
      const doi = screen.getByTestId('cv.entry.publications.0.body');
      expect(StyleSheet.flatten(doi.props.style).fontSize).toBe(12);
    });

    it('procedures show their counts', async () => {
      installJobsBackend({ me: doctor });
      await open();
      expect(await screen.findByTestId('cv.entry.procedures.0')).toHaveTextContent(/Angiography.*850/);
    });

    it('shows "Preparing…" on Download PDF while the PDF is made', async () => {
      installJobsBackend({ me: doctor });
      let finish: (v: boolean) => void = () => {};
      jest.mocked(Sharing.isAvailableAsync).mockReturnValueOnce(new Promise((r) => (finish = r)));
      await open();
      await fireEvent.press(await screen.findByTestId('cv.pdf'));
      expect(screen.getByTestId('cv.pdf')).toBeBusy();
      finish(true);
      await waitFor(() => expect(Sharing.shareAsync).toHaveBeenCalled());
    });
  });
});

// Client review 2026-12-12 (s71-s73): the side column read bigger than the website CV (CvDocument.tsx).
describe('CV side column sizes (website CvDocument)', () => {
  const flat = (s: unknown) => StyleSheet.flatten(s as never) ?? {};

  it('education: degree 12/600, institution 11 muted (was 14 and brand blue)', async () => {
    installJobsBackend({ me: full });
    await open();
    const entry = within(await screen.findByTestId('cv.entry.education.0'));
    expect(flat(entry.getByText('MBBS').props.style)).toMatchObject({ fontSize: fontSizes.sm.fontSize });
    expect(flat(entry.getByTestId('cv.entry.education.0.sub').props.style)).toMatchObject({
      fontSize: fontSizes.xs.fontSize,
      color: colors.mutedForeground,
    });
  });

  it('availability line is 12 pt (website text-xs font-medium)', async () => {
    installJobsBackend({ me: { ...full, profile: { ...full.profile, availability: 'Immediate' } } });
    await open();
    expect(flat((await screen.findByTestId('cv.entry.availability.0')).props.style)).toMatchObject({
      fontSize: fontSizes.sm.fontSize,
    });
  });
});
