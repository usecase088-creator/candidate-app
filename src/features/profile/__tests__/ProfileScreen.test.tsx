import { useFonts } from 'expo-font';
import * as ImagePicker from 'expo-image-picker';
import * as WebBrowser from 'expo-web-browser';
import { Alert, Dimensions, StyleSheet } from 'react-native';
import { fireEvent, screen, waitFor, within } from 'expo-router/testing-library';
import { http, HttpResponse } from 'msw';

import { applicantMe } from '@/test/fixtures/applications';
import { API } from '@/test/msw/handlers';
import { installJobsBackend } from '@/test/msw/jobs';
import { server } from '@/test/msw/server';
import { installXhrOverFetch } from '@/test/xhrOverFetch';
import { resetAppState, startSignedIn } from '@/test/startSignedIn';
import { colors, fontSizes, radius, shadows } from '@/theme/tokens';

jest.mock('expo-font', () => ({ ...jest.requireActual('expo-font'), useFonts: jest.fn() }));
jest.mock('expo-splash-screen', () => ({
  hideAsync: jest.fn(() => Promise.resolve()),
  preventAutoHideAsync: jest.fn(() => Promise.resolve()),
}));
jest.mock('expo-image-picker', () => ({
  launchImageLibraryAsync: jest.fn(),
  launchCameraAsync: jest.fn(),
  requestCameraPermissionsAsync: jest.fn(),
}));
jest.mock('expo-web-browser', () => ({
  openBrowserAsync: jest.fn(() => Promise.resolve({ type: 'cancel' })),
}));

let restoreXhr: () => void;
beforeAll(() => {
  restoreXhr = installXhrOverFetch();
});
afterAll(() => restoreXhr());
/** useWindowDimensions reads Dimensions.get('window'); React Native's Jest setup reports font scale 2. */
let dimensions: jest.SpyInstance | undefined;
function atWindow(width: number, fontScale: number) {
  dimensions = jest.spyOn(Dimensions, 'get').mockImplementation(() => ({ width, height: 800, scale: 3, fontScale }));
}
afterEach(() => {
  dimensions?.mockRestore();
  dimensions = undefined;
});
/**
 * The Profile tab: start the app and wait until the `me` query has landed. The grouped rows (profile.edit,
 * profile.settings ...) are already on screen while it loads, so a find* on them alone races the query.
 */
async function openProfile() {
  await startSignedIn('/profile', 'profile.screen');
  await screen.findByTestId('profile.strength');
}

beforeEach(() => {
  resetAppState();
  jest.mocked(useFonts).mockReturnValue([true, null]);
  jest.mocked(WebBrowser.openBrowserAsync).mockClear();
});

describe('Profile tab', () => {
  it('shows the candidate name, email and profile completeness', async () => {
    installJobsBackend({ me: applicantMe });
    await openProfile();
    expect(await screen.findByTestId('profile.name')).toHaveTextContent('Demo Applicant');
    expect(screen.getByTestId('profile.email')).toHaveTextContent('applicant@apronhanger.test');
    // Client review D35: the number is computed from the profile (website computeCompleteness), the same source as
    // the checklist and the builder; the stored 94 is ignored. 7 of 17 checks = 41%.
    expect(screen.getByTestId('profile.completeness')).toHaveTextContent(/41%/);
    // D32: the number sits inside a ring; screen readers still hear the full website sentence.
    expect(screen.getByTestId('profile.completeness')).toHaveProp(
      'accessibilityLabel',
      'Profile completeness: 41%',
    );
  });

  // Was D32 R2 (radius 12, soft shadow, no border). D33: the website card (radius 16, faint edge, card shadow).
  it('D33: the strength card, the section cards and the stat tiles are website cards', async () => {
    installJobsBackend({ me: richMe });
    await openProfile();
    const card = {
      backgroundColor: colors.surface,
      borderRadius: radius.card,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.cardEdge,
      boxShadow: shadows.card,
    };
    expect(StyleSheet.flatten(screen.getByTestId('profile.strength').props.style)).toMatchObject(card);
    expect(StyleSheet.flatten(screen.getByTestId('profile.section.about.card').props.style)).toMatchObject(
      card,
    );
    expect(StyleSheet.flatten(screen.getByTestId('profile.stat.experience').props.style)).toMatchObject(card);
  });

  describe('Profile redesign (client 2026-12-19): gradient cover hero', () => {
    it('the hero is a brand gradient cover with rounded bottom corners, white name and the avatar on the left', async () => {
      installJobsBackend({ me: richMe });
      await openProfile();
      const cover = within(screen.getByTestId('profile.hero')).getByTestId('profile.hero.cover');
      expect(StyleSheet.flatten(cover.props.style)).toMatchObject({
        borderBottomLeftRadius: 24,
        borderBottomRightRadius: 24,
        overflow: 'hidden',
      });
      // Decorative, so hidden from screen readers.
      expect(within(cover).getByTestId('profile.hero.gradient', { includeHiddenElements: true })).toBeOnTheScreen();
      expect(StyleSheet.flatten(screen.getByTestId('profile.name').props.style)).toMatchObject({
        color: colors.primaryForeground,
      });
      const top = screen.getByTestId('profile.hero.top');
      expect(StyleSheet.flatten(top.props.style)).toMatchObject({ flexDirection: 'row' });
      expect(within(top).getByTestId('profile.photo.open')).toBeOnTheScreen();
      expect(within(top).getByTestId('profile.name')).toHaveTextContent('Demo Applicant');
      // Client review 2026-12-12: the photo rules sit under the avatar row, not in the name column.
      // Client review D35 (s50): the photo rules moved to the photo menu.
      expect(screen.queryByTestId('profile.photo.hint')).toBeNull();
      expect(StyleSheet.flatten(screen.getByTestId('profile.name').props.style).textAlign).not.toBe('center');
    });

    it('contact lines carry the website icons (pin, mail, phone) as glass chips on the cover', async () => {
      installJobsBackend({ me: richMe });
      await openProfile();
      expect(await screen.findByTestId('profile.location.icon')).toBeOnTheScreen();
      expect(screen.getByTestId('profile.email.icon')).toBeOnTheScreen();
      expect(screen.getByTestId('profile.phone.icon')).toBeOnTheScreen();
      const chips = screen.getByTestId('profile.contacts');
      expect(StyleSheet.flatten(chips.props.style)).toMatchObject({ flexDirection: 'row', flexWrap: 'wrap' });
      expect(StyleSheet.flatten(screen.getByTestId('profile.email.chip').props.style)).toMatchObject({
        backgroundColor: colors.primaryForegroundTint,
      });
    });

    it('the completeness ring is drawn around the avatar, with the percentage in a pill', async () => {
      installJobsBackend({ me: applicantMe });
      await openProfile();
      const ring = within(screen.getByTestId('profile.hero.top')).getByTestId('profile.completeness');
      expect(ring).toHaveTextContent('41%');
      expect(within(screen.getByTestId('profile.hero.top')).getByTestId('profile.photo.open')).toBeOnTheScreen();
      // The arc fills to its value (Reanimated runs animations synchronously in Jest).
      expect(screen.getByTestId('profile.completeness.arc')).toBeOnTheScreen();
    });

    // Client review D35 (s51-s54): no second bar under the tab header; a soft edge shows once content scrolls under it.
    it('one header only: no compact bar, a decorative scroll edge instead', async () => {
      installJobsBackend({ me: richMe });
      await openProfile();
      expect(screen.queryByTestId('profile.compactHeader', { includeHiddenElements: true })).toBeNull();
      const edge = screen.getByTestId('profile.scrollEdge', { includeHiddenElements: true });
      expect(edge.props.pointerEvents).toBe('none');
    });

    it('has the website "Edit profile" and "View CV" buttons, which open the builder and the CV', async () => {
      installJobsBackend({ me: applicantMe });
      await openProfile();
      expect(screen.getByTestId('profile.hero.edit')).toHaveTextContent('Edit profile');
      expect(screen.getByTestId('profile.hero.cv')).toHaveTextContent('View CV');
      await fireEvent.press(screen.getByTestId('profile.hero.edit'));
      expect(await screen.findByTestId('builder.screen')).toBeOnTheScreen();
    });

    it('"View CV" opens the CV', async () => {
      installJobsBackend({ me: applicantMe });
      await openProfile();
      await fireEvent.press(screen.getByTestId('profile.hero.cv'));
      expect(await screen.findByTestId('cv.screen')).toBeOnTheScreen();
    });

    it('no header buttons before the CV exists (the empty card has the one "Build my CV")', async () => {
      installJobsBackend({ me: { ...applicantMe, profile: null } });
      await startSignedIn('/profile', 'profile.screen');
      expect(await screen.findByTestId('profile.empty')).toBeOnTheScreen();
      expect(screen.queryByTestId('profile.hero.edit')).toBeNull();
      expect(screen.queryByTestId('profile.hero.cv')).toBeNull();
    });
  });

  // Client review D35 (s50): "CERTIFI…" was cut; short sentence-case labels fit three tiles across.
  it('stat labels are short muted captions in sentence case, never cut', async () => {
    atWindow(360, 1);
    installJobsBackend({ me: richMe });
    await openProfile();
    const label = StyleSheet.flatten(screen.getByTestId('profile.stat.experience.label').props.style);
    expect(label).toMatchObject({ color: colors.mutedForeground });
    expect(label.textTransform).toBeUndefined();
  });

  // Client review D35 (s50/s51): the checklist lists only what is missing; its count and the percent agree.
  it('the strength card lists only the open items, with "x of y complete"', async () => {
    installJobsBackend({ me: applicantMe });
    await openProfile();
    expect(screen.getByTestId('profile.strength.subtitle')).toHaveTextContent('4 of 13 complete');
    expect(screen.getByTestId('profile.strength.percent')).toHaveTextContent('41%');
    const list = within(screen.getByTestId('profile.checklist'));
    expect(list.queryByTestId('profile.checklist.contact')).toBeNull();
    const row = list.getByTestId('profile.checklist.registration');
    expect(row).toHaveTextContent('Registration');
    expect(row).toHaveProp('accessibilityLabel', 'Registration, not complete');
    expect(row.props.accessibilityRole).toBe('button');
    expect(list.getByTestId('profile.checklist.registration.icon')).toHaveProp('name', 'circle');
  });

  it('an open checklist item opens the builder at the step that fills it', async () => {
    installJobsBackend({ me: applicantMe });
    await openProfile();
    await fireEvent.press(screen.getByTestId('profile.checklist.registration'));
    expect(await screen.findByTestId('builder.progress')).toHaveTextContent('Step 3 of 16');
  });

  it('website "Complete profile" opens the builder while completeness is under 100%', async () => {
    installJobsBackend({ me: applicantMe });
    await openProfile();
    expect(screen.getByTestId('profile.strength.complete')).toHaveTextContent('Complete profile');
    await fireEvent.press(screen.getByTestId('profile.strength.complete'));
    expect(await screen.findByTestId('builder.screen')).toBeOnTheScreen();
  });

  it('a complete profile collapses the card to one line: a check, "Profile complete", 100%', async () => {
    installJobsBackend({ me: { ...applicantMe, profile: completeProfile } });
    await openProfile();
    expect(screen.getByTestId('profile.completeness')).toHaveTextContent(/100%/);
    expect(screen.getByTestId('profile.strength.done')).toHaveTextContent('Profile complete');
    expect(screen.getByTestId('profile.strength.percent')).toHaveTextContent('100%');
    expect(screen.queryByTestId('profile.strength.complete')).toBeNull();
    expect(screen.queryByTestId('profile.checklist')).toBeNull();
  });

  it('D32: Edit profile, My CV, Settings and Sign out are grouped rows once the profile exists', async () => {
    installJobsBackend({ me: applicantMe });
    await openProfile();
    expect(await screen.findByTestId('profile.group.profile')).toBeOnTheScreen();
    expect(screen.getByTestId('profile.edit')).toHaveTextContent('Edit profile');
    expect(screen.getByTestId('profile.cv')).toHaveTextContent('My CV');
    expect(screen.getByTestId('profile.group.account')).toBeOnTheScreen();
    expect(screen.getByTestId('profile.settings')).toHaveTextContent('Settings');
    expect(screen.getByTestId('profile.signout')).toHaveTextContent('Sign out');
  });

  it('M4: with no profile yet it shows the website empty state with one "Build my CV" button and no checklist', async () => {
    installJobsBackend({ me: { ...applicantMe, profile: null } });
    await startSignedIn('/profile', 'profile.screen');
    expect(await screen.findByTestId('profile.empty')).toBeOnTheScreen();
    expect(screen.getByText("Your CV hasn't been built yet")).toBeOnTheScreen();
    expect(
      screen.getByText(
        "ApronHanger builds your professional CV from a single structured form. Once it's done, you can Quick Apply to any verified role with one tap.",
      ),
    ).toBeOnTheScreen();
    expect(screen.getByTestId('profile.edit')).toHaveTextContent('Build my CV');
    expect(screen.queryByTestId('profile.checklist')).toBeNull();
    expect(screen.queryByTestId('profile.strength.complete')).toBeNull();
    expect(screen.queryByTestId('profile.sections')).toBeNull();
    await fireEvent.press(screen.getByTestId('profile.edit'));
    expect(await screen.findByTestId('builder.screen')).toBeOnTheScreen();
  });

  it('shows Try Again when the profile cannot be loaded and still lets the user sign out', async () => {
    installJobsBackend({ me: applicantMe });
    server.use(
      http.get(`${API}/api/candidates/me`, () => HttpResponse.json({ error: 'x' }, { status: 500 })),
    );
    await startSignedIn('/profile', 'profile.screen');
    expect(await screen.findByTestId('profile.error')).toBeOnTheScreen();
    expect(screen.getByTestId('profile.signout')).toBeOnTheScreen();
  });
});

const DOCTOR =
  'Clinical Practitioners & Super Specialists (MBBS/ MD Physician/ MD/MS / DM / MCh / DNB-SS etc)';
const completeProfile = {
  ...applicantMe.profile,
  grade: 'Consultant',
  registrationNumber: 'WB/1',
  licenseStatus: 'Active',
  summary: 'Physician.',
  experience: [{ role: 'Consultant', hospital: 'AMRI', start: '2018-01' }],
  qualifications: [{ degree: 'MBBS', institution: 'CMC', year: '2012' }],
  procedures: [{ name: 'PCI', count: 2 }],
  certifications: [{ name: 'ACLS' }],
  publications: ['A note'],
  documentChecklist: ['Degree'],
};
const richMe = {
  ...applicantMe,
  supportingDocuments: [
    {
      name: 'licence.pdf',
      url: 'https://res.example.test/licence.pdf',
      publicId: 'docs/1',
      mime: 'application/pdf',
    },
    { name: '', url: 'javascript:alert(1)', publicId: 'docs/2', mime: null },
  ],
  profile: {
    ...applicantMe.profile,
    verified: true,
    role: DOCTOR,
    summary: 'Consultant physician with six years of tertiary-care experience.',
    experience: [
      {
        role: 'Consultant',
        hospital: 'AMRI',
        city: 'Kolkata',
        start: '2020-01-01',
        end: '',
        current: true,
        summary: 'Ran the OPD.',
      },
    ],
    qualifications: [{ degree: 'MBBS', institution: 'CMC Vellore', year: '2012' }],
    procedures: [
      { name: 'Central line', count: 1200 },
      { name: 'Intubation', count: 40 },
    ],
    certifications: [{ name: 'ACLS', issuer: 'AHA', year: '2021' }],
    publications: ['Sen A. Sepsis bundles. JAPI 2020'],
    registrationCouncil: 'West Bengal Medical Council',
    registrationNumber: 'WB/12345',
    availability: '30 days notice',
    availabilityStatus: 'Serving Notice Period',
    expectedSalaryMin: 20,
    expectedSalaryMax: 30,
    currentSalaryMin: 15,
    currentSalaryMax: 15,
  },
};

describe('Profile tab: website profile content', () => {
  it('shows every section the website shows, with its title', async () => {
    installJobsBackend({ me: richMe });
    await openProfile();
    const sections = within(await screen.findByTestId('profile.sections'));
    const titles: [string, string][] = [
      ['about', 'About'],
      ['experience', 'Experience'],
      ['education', 'Education'],
      ['procedures', 'Procedures & volume'],
      ['certifications', 'Licenses & certifications'],
      ['publications', 'Publications & research'],
      ['documents', 'Supporting Documents'],
      ['registration', 'Professional registration'],
      ['availability', 'Availability'],
      ['clinicalSkills', 'Clinical skills'],
      ['technicalSkills', 'Technical skills'],
      ['languages', 'Languages'],
    ];
    for (const [key, title] of titles) {
      expect(
        within(sections.getByTestId(`profile.section.${key}.header`)).getByText(title),
      ).toBeOnTheScreen();
    }
    expect(sections.getByTestId('profile.section.about')).toHaveTextContent(/six years of tertiary-care/);
    const job = sections.getByTestId('profile.section.experience.0');
    expect(job).toHaveTextContent(/Consultant/);
    // Client review D35 (s51/s70): the same period format as the CV.
    expect(job).toHaveTextContent(/Jan 2020 – Present/);
    expect(job).toHaveTextContent(/AMRI · Kolkata/);
    expect(sections.getByTestId('profile.section.education.0')).toHaveTextContent(/MBBS.*CMC Vellore.*2012/);
    expect(sections.getByTestId('profile.section.procedures.0')).toHaveTextContent(/Central line.*1200/);
    expect(sections.getByTestId('profile.section.certifications.0')).toHaveTextContent(/ACLS.*AHA.*2021/);
    expect(sections.getByTestId('profile.section.publications.0')).toHaveTextContent(
      'Sen A. Sepsis bundles. JAPI 2020',
    );
    const registration = sections.getByTestId('profile.section.registration');
    expect(registration).toHaveTextContent(/Council.*West Bengal Medical Council/);
    expect(registration).toHaveTextContent(/Reg\. number.*WB\/12345/);
    const availability = sections.getByTestId('profile.section.availability');
    expect(availability).toHaveTextContent(/30 days notice/);
    expect(availability).toHaveTextContent(/Availability Status.*Serving Notice Period/);
    expect(availability).toHaveTextContent(/Expected CTC.*₹20–30 LPA/);
    expect(availability).toHaveTextContent(/Current CTC.*₹15 LPA/);
    expect(availability).toHaveTextContent(/Preferred Locations.*Kolkata.*Bengaluru/);
    expect(sections.getByTestId('profile.section.clinicalSkills')).toHaveTextContent(/Emergency Care/);
    expect(sections.getByTestId('profile.section.technicalSkills')).toHaveTextContent(/ECG interpretation/);
    expect(sections.getByTestId('profile.section.languages')).toHaveTextContent(/Bengali/);
    // The website names a nameless file "Document {n}".
    expect(sections.getByTestId('profile.section.documents.1')).toHaveTextContent(/Document 2/);
  });

  it('hides a section that has no data, like the website', async () => {
    installJobsBackend({ me: applicantMe });
    await openProfile();
    expect(await screen.findByTestId('profile.sections')).toBeOnTheScreen();
    for (const key of [
      'about',
      'experience',
      'education',
      'procedures',
      'certifications',
      'publications',
      'documents',
      'registration',
    ]) {
      expect(screen.queryByTestId(`profile.section.${key}`)).toBeNull();
    }
    // Only the preferred locations are set: Availability shows them and no empty rows.
    const availability = screen.getByTestId('profile.section.availability');
    expect(availability).toHaveTextContent(/^AvailabilityPreferred LocationsKolkataBengaluru$/);
    expect(screen.getByTestId('profile.section.clinicalSkills')).toBeOnTheScreen();
    expect(screen.getByTestId('profile.section.languages')).toBeOnTheScreen();
  });

  it("a section's Edit opens the builder at that section's step", async () => {
    installJobsBackend({ me: richMe });
    await openProfile();
    await fireEvent.press(await screen.findByTestId('profile.section.experience.edit'));
    expect(await screen.findByTestId('builder.progress')).toHaveTextContent('Step 5 of 16');
  });

  it('a supporting document opens in the in-app browser (website "Open"); a link that is not http(s) is refused', async () => {
    installJobsBackend({ me: richMe });
    await openProfile();
    await fireEvent.press(await screen.findByTestId('profile.section.documents.0'));
    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith('https://res.example.test/licence.pdf');
    jest.mocked(WebBrowser.openBrowserAsync).mockClear();
    await fireEvent.press(screen.getByTestId('profile.section.documents.1'));
    expect(WebBrowser.openBrowserAsync).not.toHaveBeenCalled();
    expect(await screen.findByText("This link can't be opened.")).toBeOnTheScreen();
  });

  it('M1: the hero shows the location, the phone and "Verified {role}" when verified', async () => {
    installJobsBackend({ me: richMe });
    await openProfile();
    expect(await screen.findByTestId('profile.location')).toHaveTextContent('Kolkata, West Bengal');
    expect(screen.getByTestId('profile.phone')).toHaveTextContent('9876500088');
    expect(screen.getByTestId('profile.verified')).toHaveTextContent(`Verified ${DOCTOR}`);
  });

  it('M1: no verified badge when the profile is not verified', async () => {
    installJobsBackend({ me: applicantMe });
    await openProfile();
    expect(await screen.findByTestId('profile.location')).toBeOnTheScreen();
    expect(screen.queryByTestId('profile.verified')).toBeNull();
  });

  it('M2: the stats strip shows Experience, Procedures, Certifications, Expected CTC and Current CTC', async () => {
    installJobsBackend({ me: richMe });
    await openProfile();
    expect(await screen.findByTestId('profile.stat.experience')).toHaveTextContent(/6 yrs.*Experience/);
    expect(screen.getByTestId('profile.stat.procedures')).toHaveTextContent(/1,240.*Procedures/);
    expect(screen.getByTestId('profile.stat.certifications')).toHaveTextContent(/1.*Certifications/);
    expect(screen.getByTestId('profile.stat.expectedCtc')).toHaveTextContent(/₹20–30 LPA.*Expected CTC/);
    expect(screen.getByTestId('profile.stat.currentCtc')).toHaveTextContent(/₹15 LPA.*Current CTC/);
  });

  it('M2: a salary that is not set shows a dash', async () => {
    installJobsBackend({ me: applicantMe });
    await openProfile();
    expect(await screen.findByTestId('profile.stat.expectedCtc')).toHaveTextContent(/—.*Expected CTC/);
  });
});

describe('Settings', () => {
  it('shows the app version and opens the privacy policy in the in-app browser', async () => {
    installJobsBackend({ me: applicantMe });
    await startSignedIn('/settings', 'settings.screen');
    expect(screen.getByTestId('settings.version')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('settings.privacy'));
    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith(
      expect.stringMatching(/^https:\/\/apronhanger\.work\//),
    );
  });

  it("M14: the website footer's Legal & Policies links: About, Code of Conduct, Privacy Policy, Terms & Conditions", async () => {
    installJobsBackend({ me: applicantMe });
    await startSignedIn('/settings', 'settings.screen');
    expect(screen.getByTestId('settings.group.about.header')).toHaveTextContent('Legal & Policies');
    const group = within(screen.getByTestId('settings.group.about'));
    expect(group.getByTestId('settings.aboutPdf')).toHaveTextContent('About');
    expect(group.getByTestId('settings.conduct')).toHaveTextContent('Code of Conduct');
    await fireEvent.press(group.getByTestId('settings.aboutPdf'));
    expect(WebBrowser.openBrowserAsync).toHaveBeenLastCalledWith(
      'https://apronhanger.work/APRONHANGER_About.pdf',
    );
    await fireEvent.press(group.getByTestId('settings.conduct'));
    expect(WebBrowser.openBrowserAsync).toHaveBeenLastCalledWith(
      'https://apronhanger.work/APRONHANGER_Code_of_Conduct.pdf',
    );
    for (const id of ['settings.aboutPdf', 'settings.conduct']) {
      expect(screen.getByTestId(`${id}.icon`)).toHaveProp('tintColor', colors.brand);
    }
  });

  // Client review D35 (s60): legal rows end in a chevron (no web-style "open in new window" icon).
  it('legal rows end in the list chevron, not an external-link icon', async () => {
    installJobsBackend({ me: applicantMe });
    await startSignedIn('/settings', 'settings.screen');
    for (const id of ['settings.aboutPdf', 'settings.conduct', 'settings.privacy', 'settings.terms']) {
      expect(screen.queryByTestId(`${id}.external`)).toBeNull();
      expect(screen.getByTestId(`${id}.chevron`)).toBeOnTheScreen();
    }
  });

  it('signs out', async () => {
    installJobsBackend({ me: applicantMe });
    await startSignedIn('/settings', 'settings.screen');
    await fireEvent.press(screen.getByTestId('settings.signout'));
    expect(await screen.findByTestId('login.screen')).toBeOnTheScreen();
  });

  it('D32: About and Account are grouped lists; Delete account is the last, red-text row', async () => {
    installJobsBackend({ me: applicantMe });
    await startSignedIn('/settings', 'settings.screen');
    expect(screen.getByTestId('settings.group.about')).toBeOnTheScreen();
    // M14: the website footer's label.
    expect(screen.getByTestId('settings.terms')).toHaveTextContent('Terms & Conditions');
    await fireEvent.press(screen.getByTestId('settings.terms'));
    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith(expect.stringMatching(/terms/i));
    // D32 R2 (issue 19): Delete account is the last row of the Account group instead of a group of its own.
    expect(screen.queryByTestId('settings.group.danger')).toBeNull();
    const account = within(screen.getByTestId('settings.group.account'));
    expect(account.getByTestId('settings.signout')).toBeOnTheScreen();
    expect(account.getByTestId('settings.delete')).toBeOnTheScreen();
    expect(account.getByTestId('settings.group.account.footer')).toHaveTextContent(
      'Deletes your profile, CV, photo, documents and saved jobs. Your applications stay with the hospitals.',
    );
    expect(screen.getByTestId('settings.delete.title')).toHaveStyle({ color: colors.errorText });
    await fireEvent.press(screen.getByTestId('settings.delete'));
    expect(await screen.findByTestId('delete.screen')).toBeOnTheScreen();
  });

  it('D32 R2 (issue 19): every leading icon is brand blue, the destructive row carries a red trash icon', async () => {
    installJobsBackend({ me: applicantMe });
    await startSignedIn('/settings', 'settings.screen');
    for (const id of ['settings.privacy', 'settings.terms', 'settings.signout']) {
      expect(screen.getByTestId(`${id}.icon`)).toHaveProp('tintColor', colors.brand);
    }
    expect(screen.getByTestId('settings.delete.icon')).toHaveProp('tintColor', colors.errorText);
  });
});

describe('Profile tab navigation', () => {
  it('opens the profile builder', async () => {
    installJobsBackend({ me: applicantMe });
    await openProfile();
    await fireEvent.press(await screen.findByTestId('profile.edit'));
    expect(await screen.findByTestId('builder.screen')).toBeOnTheScreen();
  });

  it('opens Settings', async () => {
    installJobsBackend({ me: applicantMe });
    await openProfile();
    await fireEvent.press(await screen.findByTestId('profile.settings'));
    expect(await screen.findByTestId('settings.screen')).toBeOnTheScreen();
  });
});

describe('Profile photo', () => {
  const photo = (name = 'me.jpg', fileSize = 1000) =>
    ({
      canceled: false,
      assets: [{ uri: `file:///cache/${name}`, fileName: name, fileSize, mimeType: 'image/jpeg' }],
    }) as never;
  const setup = (me = applicantMe) => {
    const calls: string[] = [];
    installJobsBackend({ me });
    server.use(
      http.post(`${API}/api/upload/avatar`, () => {
        calls.push('POST avatar');
        return HttpResponse.json({ url: 'https://res.example.test/a.jpg', publicId: 'avatars/a' });
      }),
      http.delete(`${API}/api/upload/avatar`, () => {
        calls.push('DELETE avatar');
        return HttpResponse.json({ success: true });
      }),
    );
    return calls;
  };

  // D32 R2 (issue 12): one photo control. Client UI round (Dec 2026, "origin-aware menu"): the avatar and its camera
  // badge open a small menu that grows out of the spot that was tapped (OriginMenu); a tap outside closes it.
  const item = (key: string) => screen.getByTestId(`profile.photo.menu.item.${key}`);
  const openSheet = async (via = 'profile.photo.change') => {
    await fireEvent.press(await screen.findByTestId(via), { nativeEvent: { pageX: 300, pageY: 200 } });
    return screen.findByTestId('profile.photo.menu.panel');
  };

  it('R3 a11y P3-10: screen readers get one photo control (the avatar); the menu closes on the escape gesture', async () => {
    setup();
    await openProfile();
    const badge = await screen.findByTestId('profile.photo.change');
    expect(badge.props.accessible).toBe(false);
    expect(screen.getByTestId('profile.photo.open').props.accessibilityState).toMatchObject({ busy: false });
    const menu = await openSheet('profile.photo.open');
    expect(menu.props.accessibilityRole).toBe('menu');
    expect(typeof menu.props.onAccessibilityEscape).toBe('function');
  });

  it('the photo options live in a menu from the avatar, not under it', async () => {
    setup();
    await openProfile();
    expect(screen.queryByTestId('profile.photo.menu.panel')).toBeNull();
    await openSheet();
    expect(item('camera')).toHaveTextContent('Take photo');
    expect(item('gallery')).toHaveTextContent('Choose from gallery');
  });

  it('tapping the avatar itself opens the same menu', async () => {
    setup();
    await openProfile();
    await openSheet('profile.photo.open');
    expect(item('gallery')).toBeOnTheScreen();
  });

  it('a tap outside closes the menu and changes nothing', async () => {
    const calls = setup();
    jest.mocked(ImagePicker.launchImageLibraryAsync).mockClear();
    await openProfile();
    await openSheet();
    await fireEvent.press(screen.getByTestId('profile.photo.menu.backdrop'));
    await waitFor(() => expect(screen.queryByTestId('profile.photo.menu.panel')).toBeNull());
    expect(ImagePicker.launchImageLibraryAsync).not.toHaveBeenCalled();
    expect(calls).toEqual([]);
  });

  it('uploads a picture chosen from the gallery', async () => {
    const calls = setup();
    jest.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValueOnce(photo());
    await openProfile();
    await openSheet();
    await fireEvent.press(item('gallery'));
    await waitFor(() => expect(calls).toEqual(['POST avatar']));
    expect(screen.queryByTestId('profile.photo.menu.panel')).toBeNull();
    expect(await screen.findByText('Profile picture updated successfully!')).toBeOnTheScreen();
  });

  // Client review D35 (s50): the picture rules sit in the photo menu, not on the cover.
  it('shows the website hint for the picture rules in the photo menu, not on the cover', async () => {
    setup();
    await openProfile();
    expect(screen.queryByTestId('profile.photo.hint')).toBeNull();
    await openSheet();
    expect(screen.getByTestId('profile.photo.menu.footnote')).toHaveTextContent(
      'Max file size: 5MB • JPG, PNG, or WEBP',
    );
  });

  it('takes a photo with the camera', async () => {
    const calls = setup();
    jest.mocked(ImagePicker.requestCameraPermissionsAsync).mockResolvedValueOnce({
      granted: true,
      canAskAgain: true,
    } as never);
    jest.mocked(ImagePicker.launchCameraAsync).mockResolvedValueOnce(photo('cam.jpg'));
    await openProfile();
    await openSheet();
    await fireEvent.press(item('camera'));
    await waitFor(() => expect(calls).toEqual(['POST avatar']));
  });

  it('refuses a picture over 5 MB without uploading it', async () => {
    const calls = setup();
    jest.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValueOnce(photo('big.jpg', 6 * 1024 * 1024));
    await openProfile();
    await openSheet();
    await fireEvent.press(item('gallery'));
    expect(await screen.findByText('Profile picture must be less than 5MB.')).toBeOnTheScreen();
    expect(calls).toEqual([]);
  });

  it('removes the picture after a confirm, only when there is one', async () => {
    const calls = setup({ ...applicantMe, avatarUrl: 'https://res.example.test/a.jpg' } as never);
    const alert = jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => {
      buttons?.find((b) => b.text === 'Remove')?.onPress?.();
    });
    await openProfile();
    await openSheet();
    expect(item('remove')).toHaveTextContent('Remove photo');
    await fireEvent.press(item('remove'));
    await waitFor(() => expect(calls).toEqual(['DELETE avatar']));
    expect(await screen.findByText('Profile picture removed.')).toBeOnTheScreen();
    alert.mockRestore();
  });

  it('has no Remove option without a picture', async () => {
    setup();
    await openProfile();
    await openSheet();
    expect(item('gallery')).toBeOnTheScreen();
    expect(screen.queryByTestId('profile.photo.menu.item.remove')).toBeNull();
  });
});

// Client review 2026-12-12 (s50-s54): the profile read long and big next to the website.
describe('website-compact profile', () => {
  const flat = (s: unknown) => StyleSheet.flatten(s as never) ?? {};

  // Redesign 2026-12-19 (client: "old style"): the stats become a sideways strip of fixed tiles with icons; this
  // replaces the round 2/3 two-column grid and its one-per-row large-font rule (a fixed tile never squeezes a label).
  // Client review D35 (s50): three whole tiles fit the width (360: (360 - 32 - 2 × 8) / 3 = 104), so the third is
  // never cut mid-word; the rest scroll in.
  it('the stats are a horizontal strip; three compact tiles fit the width exactly', async () => {
    atWindow(360, 1);
    installJobsBackend({ me: richMe });
    await openProfile();
    const stats = screen.getByTestId('profile.stats');
    expect(stats.props.horizontal).toBe(true);
    expect(flat(screen.getByTestId('profile.stat.experience').props.style).width).toBe(104);
    expect(screen.getByTestId('profile.stat.experience.icon')).toBeOnTheScreen();
  });

  it('the strength checklist is the compact website list: 12-pt text, 14-pt icons, short rows', async () => {
    installJobsBackend({ me: applicantMe });
    await openProfile();
    const list = screen.getByTestId('profile.checklist');
    expect(flat(within(list).getByText('Registration').props.style)).toMatchObject({
      fontSize: fontSizes.sm.fontSize,
    });
    expect(within(list).getByTestId('profile.checklist.registration.icon')).toHaveProp('size', 14);
    expect(
      flat(within(list).getByTestId('profile.checklist.registration').props.style).minHeight,
    ).toBeLessThanOrEqual(32);
  });

  // Client review D35 (s51-s54): lighter cards, no tinted header band, a pencil instead of the word "Edit".
  it('section titles are a light header: 13-pt title and a pencil Edit button, no band', async () => {
    installJobsBackend({ me: richMe });
    await openProfile();
    const card = screen.getByTestId('profile.section.about.card');
    const header = within(card).getByTestId('profile.section.about.header');
    expect(flat(within(header).getByText('About').props.style)).toMatchObject({
      fontSize: fontSizes.md.fontSize,
    });
    expect(flat(header.props.style).backgroundColor).toBeUndefined();
    expect(within(header).queryByText('Edit')).toBeNull();
    const edit = within(header).getByTestId('profile.section.about.edit');
    expect(edit).toHaveProp('accessibilityLabel', 'Edit About');
    expect(within(header).getByTestId('profile.section.about.edit.icon')).toHaveProp('name', 'pencil');
    await fireEvent.press(edit);
    expect(await screen.findByTestId('builder.screen')).toBeOnTheScreen();
  });

  it('each card header starts with a small plain icon, not a tinted tile', async () => {
    installJobsBackend({ me: richMe });
    await openProfile();
    for (const key of ['about', 'experience']) {
      const tile = screen.getByTestId(`profile.section.${key}.icon`);
      expect(flat(tile.props.style).backgroundColor).toBeUndefined();
    }
  });

  // Client review D35 (s53/s54): the availability pairs sit in a two-column grid; every chip has one style.
  it('availability is a two-column grid and all chips share one style', async () => {
    atWindow(360, 1); // normal text; at large text the grid is one column (next test)
    installJobsBackend({ me: richMe });
    await openProfile();
    expect(flat(screen.getByTestId('profile.section.availability.grid').props.style)).toMatchObject({
      flexDirection: 'row',
      flexWrap: 'wrap',
    });
    expect(flat(screen.getByTestId('profile.section.availability.field.0').props.style)).toMatchObject({
      width: '50%',
    });
    const clinical = flat(screen.getByTestId('profile.section.clinicalSkills.0').props.style);
    const technical = flat(screen.getByTestId('profile.section.technicalSkills.0').props.style);
    const location = flat(screen.getByTestId('profile.section.availability.location.0').props.style);
    expect(clinical.backgroundColor).toBe(technical.backgroundColor);
    expect(location.backgroundColor).toBe(technical.backgroundColor);
  });

  // Phone 2026-12-20: at font scale 2 on 320 pt a half-width cell split "Availability" mid-word.
  it('at large text the availability pairs take the full width, one per row', async () => {
    atWindow(320, 2);
    installJobsBackend({ me: richMe });
    await openProfile();
    expect(flat(screen.getByTestId('profile.section.availability.field.0').props.style)).toMatchObject({
      width: '100%',
    });
  });

  it('the Profile & CV links group is named for what it holds', async () => {
    installJobsBackend({ me: richMe });
    await openProfile();
    expect(screen.getByTestId('profile.group.profile.header')).toHaveTextContent('Profile & CV');
  });

  it('stat labels are never cut: no line limit, the tile grows in height instead', async () => {
    installJobsBackend({ me: richMe });
    await openProfile();
    expect(flat(screen.getByTestId('profile.stat.experience').props.style).height).toBeUndefined();
    expect(screen.getByTestId('profile.stat.experience.label').props.numberOfLines).toBeUndefined();
  });

  it('numbers count up to their value; a value with no leading number (a range, a dash) is shown as it is', async () => {
    installJobsBackend({ me: richMe });
    await openProfile();
    await waitFor(() => expect(screen.getByTestId('profile.stat.procedures.value')).toHaveTextContent('1,240'));
    expect(screen.getByTestId('profile.stat.experience.value')).toHaveTextContent('6 yrs');
    expect(screen.getByTestId('profile.stat.expectedCtc.value')).toHaveTextContent('₹20–30 LPA');
  });

  // Round 3 review (x08): at 320 dp and font 2.0 "CERTIFICATIONS" broke mid-word; the label drops the tracking and
  // the tile widens so the word fits.
  it('at a large font the stat labels drop the tracking and the tiles widen, so no word breaks', async () => {
    atWindow(320, 2);
    installJobsBackend({ me: richMe });
    await openProfile();
    // Two tiles across: (320 - 32 - 8) / 2 = 140.
    expect(flat(screen.getByTestId('profile.stat.certifications').props.style).width).toBe(140);
    expect(screen.getByTestId('profile.stat.certifications.label').props.numberOfLines).toBeUndefined();
  });

  it('the strength card has a segmented bar, one segment per checklist item, done ones in brand blue', async () => {
    installJobsBackend({ me: applicantMe });
    await openProfile();
    const bar = screen.getByTestId('profile.strength.bar');
    for (let i = 0; i < 13; i++) expect(within(bar).getByTestId(`profile.strength.bar.${i}`)).toBeOnTheScreen();
    expect(within(bar).queryByTestId('profile.strength.bar.13')).toBeNull();
    // Item 0 (Contact details) is done, item 3 (Registration) is not.
    expect(screen.getByTestId('profile.strength.bar.0.fill')).toBeOnTheScreen();
    expect(screen.queryByTestId('profile.strength.bar.3.fill')).toBeNull();
  });

  // Round 3 review (x07): headline, city and e-mail were cut with "…" at large text; the website wraps them.
  it('the headline and contact lines wrap instead of being cut', async () => {
    installJobsBackend({ me: richMe });
    await openProfile();
    expect(screen.getByTestId('profile.headline').props.numberOfLines).toBeUndefined();
    // Round 5 (x07): a headline saved on the server has plain " · "; the dot must never start a wrapped line.
    expect(String(screen.getByTestId('profile.headline').props.children)).not.toMatch(/ ·/);
    expect(screen.getByTestId('profile.email').props.numberOfLines).toBeUndefined();
  });

  // Round 3 review (s50): the two header buttons left the right of the card empty.
  it('Edit profile and View CV share the row in two equal halves', async () => {
    installJobsBackend({ me: richMe });
    await openProfile();
    for (const id of ['profile.hero.edit', 'profile.hero.cv']) {
      expect(flat(screen.getByTestId(`${id}.slot`).props.style)).toMatchObject({ flex: 1 });
      expect(flat(screen.getByTestId(id).props.style)).toMatchObject({ alignSelf: 'stretch' });
    }
  });

  // Round 4 review (x07/x08): at font 2.0 the halves were too narrow ("Edit profile" touched the edge); they stack.
  it('above 1.3x font scale the header buttons stack, full width', async () => {
    atWindow(320, 2);
    installJobsBackend({ me: richMe });
    await openProfile();
    expect(flat(screen.getByTestId('profile.hero.actions').props.style)).toMatchObject({ flexDirection: 'column' });
  });

  // Redesign 2026-12-19: experience and education read as a timeline (a line on the left with a dot per entry); the
  // hospital name and year stay in the profile blue (round 3).
  // Client review D35 (s52): blue is for actions only; the hospital and the year are grey meta.
  it('experience and education are a timeline: a line, a dot per entry, grey hospital / year', async () => {
    installJobsBackend({ me: richMe });
    await openProfile();
    expect(screen.getByTestId('profile.section.experience.timeline')).toBeOnTheScreen();
    expect(screen.getByTestId('profile.section.education.timeline')).toBeOnTheScreen();
    expect(flat(screen.getByTestId('profile.section.experience.0.dot').props.style)).toMatchObject({
      backgroundColor: colors.brand,
    });
    expect(flat(screen.getByTestId('profile.section.experience.0.hospital').props.style)).toMatchObject({
      color: colors.mutedForeground,
    });
    expect(screen.getByTestId('profile.section.education.0.dot')).toBeOnTheScreen();
    expect(flat(screen.getByTestId('profile.section.education.0.year').props.style)).toMatchObject({
      color: colors.mutedForeground,
    });
  });
});
