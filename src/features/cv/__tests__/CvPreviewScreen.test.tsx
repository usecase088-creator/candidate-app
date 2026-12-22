import { useFonts } from 'expo-font';
import * as Sharing from 'expo-sharing';
import * as WebBrowser from 'expo-web-browser';
import { fireEvent, screen, waitFor, within } from 'expo-router/testing-library';
import { AccessibilityInfo, Dimensions, StyleSheet } from 'react-native';

import { fakePdf } from '@/test/fakePdf';
import { applicantMe } from '@/test/fixtures/applications';
import { installJobsBackend } from '@/test/msw/jobs';
import { resetAppState, startSignedIn } from '@/test/startSignedIn';
import { colors, shadows } from '@/theme/tokens';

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
  fakePdf.reset();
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
    expect(screen.getByText('Experience')).toBeOnTheScreen();
    expect(screen.getByText('Consultant')).toBeOnTheScreen();
    expect(screen.getByText('Education & Qualifications')).toBeOnTheScreen();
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
    expect(await screen.findByTestId('pdf.screen')).toBeOnTheScreen();
    expect(fakePdf.mounts).toEqual(['https://res.example/my-cv.pdf']);
    expect(WebBrowser.openBrowserAsync).not.toHaveBeenCalled();
  });

  it('D33 #7: Download PDF, Attached Document and Edit CV are compact buttons above the CV', async () => {
    installJobsBackend({ me: { ...full, cvUrl: 'https://res.example/my-cv.pdf' } });
    await open();
    expect(await screen.findByTestId('cv.actions')).toBeOnTheScreen();
    // D36 item 25: the button opens the share sheet, so it says so (the website says "Download PDF").
    expect(screen.getByTestId('cv.pdf')).toHaveTextContent('Share / save CV');
    expect(screen.getByTestId('cv.pdf').props.accessibilityLabel).toBe('Share / save CV');
    expect(screen.getByTestId('cv.document')).toHaveTextContent('Attached Document');
    expect(screen.getByTestId('cv.edit')).toHaveTextContent('Edit CV');
    await fireEvent.press(screen.getByTestId('cv.document'));
    expect(await screen.findByTestId('pdf.screen')).toBeOnTheScreen();
    expect(fakePdf.mounts).toEqual(['https://res.example/my-cv.pdf']);
  });

  it('shows the registration once, key procedures and research figures as plain text', async () => {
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
              keyProcedures: ['PTCA', 'Rotablation'],
            },
          ],
          publicationDetails: [{ title: 'Primary PCI outcomes', citations: 18 }],
          hIndex: '6',
        },
      },
    });
    await open();
    // Client review D35: council, number and status together in the Registration section only.
    const reg = await screen.findByTestId('cv.section.registration');
    expect(reg).toHaveTextContent(/Council.*West Bengal Medical Council.*Reg\. no\..*WBMC\/2017\/45821/);
    expect(screen.getAllByText(/WBMC\/2017\/45821/)).toHaveLength(1);
    expect(screen.queryByTestId('cv.registration')).toBeNull();
    expect(screen.getByTestId('cv.entry.experience.0.key')).toHaveTextContent(
      'Key procedures: PTCA, Rotablation',
    );
    expect(screen.getByTestId('cv.stats.publications')).toHaveTextContent('Citations 18 · h-index 6');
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
        linkedinUrl: 'https://www.linkedin.com/in/ananya/',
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

    it('one plain paper sheet: hairline border, soft card shadow, no gradient, badge, rule colour bar or tiles', async () => {
      installJobsBackend({ me: doctor });
      await open();
      const sheet = await screen.findByTestId('cv.sheet');
      expect(StyleSheet.flatten(sheet.props.style)).toMatchObject({
        backgroundColor: colors.surface,
        borderWidth: StyleSheet.hairlineWidth,
        boxShadow: shadows.card,
        padding: 20,
      });
      expect(screen.queryByTestId('cv.header.gradient')).toBeNull();
      expect(screen.queryByTestId('cv.badge')).toBeNull();
      expect(screen.queryByText('Doctor CV')).toBeNull();
      expect(screen.queryByTestId('cv.header.accent')).toBeNull();
      expect(screen.queryByTestId('cv.metrics')).toBeNull();
    });

    // Client review D35 (s70): one contact item per line with its icon; an item never breaks across lines.
    it('masthead: the name 24/700, title line, one contact item per line with an icon, then a brand rule', async () => {
      installJobsBackend({ me: doctor });
      await open();
      const name = await screen.findByTestId('cv.name');
      expect(StyleSheet.flatten(name.props.style)).toMatchObject({
        fontSize: 24,
        fontFamily: 'Inter_700Bold',
      });
      expect(screen.getByTestId('cv.titleLine')).toHaveTextContent('General Medicine');
      expect(screen.getByTestId('cv.contact.email')).toHaveTextContent('ananya@example.test');
      expect(screen.getByTestId('cv.contact.phone')).toHaveTextContent('9830012345');
      expect(screen.getByTestId('cv.contact.location')).toHaveTextContent('Kolkata, West Bengal');
      expect(screen.getByTestId('cv.contact.location.icon')).toBeOnTheScreen();
      expect(screen.getByTestId('cv.contact.linkedin')).toHaveTextContent('linkedin.com/in/ananya');
      expect(screen.getByTestId('cv.contact.linkedin.icon')).toBeOnTheScreen();
      expect(screen.getByTestId('cv.contact.location.text').props.numberOfLines).toBe(1);
      expect(StyleSheet.flatten(screen.getByTestId('cv.masthead.rule').props.style)).toMatchObject({
        height: 1.5,
        backgroundColor: colors.brand,
      });
    });

    it('figures are one plain line, and a zero is never shown', async () => {
      installJobsBackend({ me: doctor });
      await open();
      expect(await screen.findByTestId('cv.figures')).toHaveTextContent(
        '7+ years experience · 850+ procedures',
      );
      expect(screen.queryByText(/\b0 (publications|citations)/)).toBeNull();
    });

    it('the summary is the first section, under the rule', async () => {
      installJobsBackend({
        me: { ...doctor, profile: { ...doctor.profile, summary: 'Interventional cardiologist.' } },
      });
      await open();
      expect(await screen.findByTestId('cv.section.summary.title')).toHaveTextContent('Professional Summary');
      expect(screen.getByTestId('cv.summary')).toHaveTextContent('Interventional cardiologist.');
    });

    it('section titles are small uppercase tracked brand headings with a rule, and no icon tiles', async () => {
      installJobsBackend({ me: doctor });
      await open();
      const title = await screen.findByTestId('cv.section.experience.title');
      expect(title).toHaveTextContent('Experience');
      const style = StyleSheet.flatten(title.props.style);
      expect(style).toMatchObject({ textTransform: 'uppercase', fontSize: 11, color: colors.brandText });
      expect(style.letterSpacing).toBeCloseTo(1.2);
      expect(screen.getByTestId('cv.section.experience.rule')).toBeOnTheScreen();
      expect(screen.queryByTestId('cv.section.experience.icon')).toBeNull();
    });

    it('an experience entry: role, organisation · city, dates on the right, description', async () => {
      // A 412-pt phone at normal text size. useWindowDimensions reads Dimensions.get('window'); React Native's Jest
      // setup reports font scale 2, which stacks the dates.
      const dims = jest
        .spyOn(Dimensions, 'get')
        .mockImplementation(() => ({ width: 412, height: 915, scale: 2.625, fontScale: 1 }));
      installJobsBackend({ me: doctor });
      await open();
      const entry = await screen.findByTestId('cv.entry.experience.0');
      expect(entry).toHaveTextContent(/Consultant/);
      expect(screen.getByTestId('cv.entry.experience.0.sub')).toHaveTextContent('AMRI · Kolkata');
      const dates = screen.getByTestId('cv.entry.experience.0.dates');
      expect(dates).toHaveTextContent(/Aug 2021 – Present/);
      expect(StyleSheet.flatten(dates.props.style)).toMatchObject({ textAlign: 'right', flexShrink: 0 });
      expect(screen.getByTestId('cv.entry.experience.0.body')).toHaveTextContent('Leads the cath lab.');
      // A resume entry, not a card: no border, shadow or colour bar.
      expect(StyleSheet.flatten(entry.props.style).borderWidth).toBeUndefined();
      expect(screen.queryByTestId('cv.entry.experience.0.accent')).toBeNull();
      dims.mockRestore();
    });

    it('at large text the dates go under the title instead of squeezing it', async () => {
      installJobsBackend({ me: doctor });
      await open();
      const dates = await screen.findByTestId('cv.entry.experience.0.dates');
      expect(StyleSheet.flatten(dates.props.style)).toMatchObject({ textAlign: 'left' });
    });

    // Client review D35: skills, technical skills and languages are one block with a label per row.
    it('skills are plain comma-separated text in one labelled block, not chips', async () => {
      installJobsBackend({
        me: {
          ...doctor,
          profile: { ...doctor.profile, clinicalSkills: ['PTCA', 'Echo'], languages: ['English'] },
        },
      });
      await open();
      expect(await screen.findByTestId('cv.entry.skills.0')).toHaveTextContent(/Clinical.*PTCA, Echo/);
      expect(screen.getByTestId('cv.section.skills.title')).toHaveTextContent('Skills & Languages');
      expect(screen.queryByTestId('cv.section.languages')).toBeNull();
      expect(screen.queryByTestId('cv.chip.PTCA')).toBeNull();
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
      expect(StyleSheet.flatten(sub.props.style).color).toBe(colors.mutedForeground);
      const doi = screen.getByTestId('cv.entry.publications.0.body');
      expect(StyleSheet.flatten(doi.props.style).fontSize).toBe(12);
    });

    it('procedures are a plain two-column list with their counts', async () => {
      installJobsBackend({ me: doctor });
      await open();
      const row = await screen.findByTestId('cv.entry.procedures.0');
      expect(row).toHaveTextContent('Angiography — 850');
      expect(StyleSheet.flatten(row.props.style)).toMatchObject({ width: '50%' });
    });

    it('empty sections are not shown', async () => {
      installJobsBackend({ me: doctor });
      await open();
      await screen.findByTestId('cv.sheet');
      expect(screen.queryByTestId('cv.section.publications')).toBeNull();
      expect(screen.queryByTestId('cv.section.certifications')).toBeNull();
    });

    // Client review D35 (s70): a full-width Download PDF, then the two secondaries in one row at equal width.
    // Found on the phone (2026-12-19): two half-width slots cut "Attached Document" to "Attached Documen". Each slot
    // now starts at its label's width and they share what is left, so the long website label fits at 360 pt.
    it('Download PDF is full width; Attached Document and Edit CV share the next row, each wide enough for its label', async () => {
      const dims = jest
        .spyOn(Dimensions, 'get')
        .mockImplementation(() => ({ width: 360, height: 800, scale: 3, fontScale: 1 }));
      installJobsBackend({ me: doctor });
      await open();
      const actions = await screen.findByTestId('cv.actions');
      expect(within(actions).getByTestId('cv.pdf')).toBeOnTheScreen();
      const row = within(actions).getByTestId('cv.actions.secondary');
      expect(StyleSheet.flatten(row.props.style)).toMatchObject({ flexDirection: 'row' });
      for (const id of ['cv.document.slot', 'cv.edit.slot']) {
        expect(StyleSheet.flatten(within(row).getByTestId(id).props.style)).toMatchObject({ flexGrow: 1, flexShrink: 1, flexBasis: 'auto' });
      }
      expect(StyleSheet.flatten(screen.getByTestId('cv.pdf').props.style)).toMatchObject({ alignSelf: 'stretch' });
      dims.mockRestore();
    });

    it('on a 320 pt phone the two secondary actions stack, so neither label is cut', async () => {
      const dims = jest
        .spyOn(Dimensions, 'get')
        .mockImplementation(() => ({ width: 320, height: 640, scale: 2, fontScale: 1 }));
      installJobsBackend({ me: doctor });
      await open();
      const row = await screen.findByTestId('cv.actions.secondary');
      expect(StyleSheet.flatten(row.props.style)).toMatchObject({ flexDirection: 'column' });
      dims.mockRestore();
    });

    it('at large text the two secondary actions stack', async () => {
      installJobsBackend({ me: doctor });
      await open();
      const row = await screen.findByTestId('cv.actions.secondary');
      expect(StyleSheet.flatten(row.props.style)).toMatchObject({ flexDirection: 'column' });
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

describe('CV entry sizes', () => {
  const flat = (x: unknown) => StyleSheet.flatten(x as never) ?? {};

  it('entry titles are 13/600, sub lines 12 muted', async () => {
    installJobsBackend({ me: full });
    await open();
    const entry = within(await screen.findByTestId('cv.entry.education.0'));
    expect(flat(entry.getByText('MBBS').props.style)).toMatchObject({
      fontSize: 13,
      fontFamily: 'Inter_600SemiBold',
    });
    expect(flat(entry.getByTestId('cv.entry.education.0.sub').props.style)).toMatchObject({
      fontSize: 12,
      color: colors.mutedForeground,
    });
  });

  it('availability is a plain 13 pt line', async () => {
    installJobsBackend({ me: { ...full, profile: { ...full.profile, availability: 'Immediate' } } });
    await open();
    expect(flat((await screen.findByTestId('cv.entry.availability.0')).props.style)).toMatchObject({
      fontSize: 13,
    });
  });
});
