import { Dimensions, StyleSheet } from 'react-native';

import { resetSessionForTests, useSession } from '@/features/auth/sessionStore';
import { haptic } from '@/lib/haptics';
import { application } from '@/test/fixtures/applications';
import { installApplicationsBackend } from '@/test/msw/applications';
import { colors, radius, shadows, spacing } from '@/theme/tokens';
import { makeJob } from '@/test/msw/jobs';
import { fireEvent, renderWithProviders, screen, within } from '@/test/render';

import { JobRow } from '../JobRow';

jest.mock('@/lib/haptics', () => ({ haptic: jest.fn() }));

const flat = (s: unknown) => StyleSheet.flatten(s as never) ?? {};
afterEach(() => jest.clearAllMocks());

const job = makeJob({
  id: 'n1',
  role: 'Staff Nurse',
  hospital: 'Seed City Multispeciality Hospital',
  hospitalVerified: true,
  hospitalLogoUrl: null,
  specialty: 'Nursing',
  type: 'Full-time',
  experienceMin: 1,
  experienceMax: 5,
  salaryMin: 3,
  salaryMax: 4.5,
  location: 'Kolkata, West Bengal',
  postedDays: 0,
  // No postedOn: these jobs set their age with postedDays (the fallback). The shared fixture's postedOn would date
  // them all 25 Oct 2026, and the app now works the age out from postedOn (bug fix 2026-12-19).
  postedOn: null,
  matchPercent: 52,
});

// D33 (UI-ROUND3.md, client #3 and #4): the website job card (candidates/src/components/jobs/JobCard.tsx). One white
// card per job with depth and a 12-pt gap, 16-pt side margins: logo, hospital + Verified, location, role, specialty,
// tinted type / experience / salary pills, then "Today" left and the match ring right (D36: no "View Details").
// Was the D32 compact row (role first, one meta line, match pill, hairline between rows).
describe('JobRow (website job card)', () => {
  afterEach(() => jest.restoreAllMocks());

  // Found on the phone (2026-12-20, 320 pt, font scale 2): beside the logo the hospital name had too little room and
  // Android split a word ("Seed City M / ultispeciality"). At large text the name goes under the logo, full width.
  it('at large text the hospital block sits under the logo (full width); at normal text beside it', async () => {
    jest
      .spyOn(Dimensions, 'get')
      .mockImplementation(() => ({ width: 320, height: 640, scale: 2, fontScale: 2 }));
    await renderWithProviders(<JobRow job={job} saved={false} onOpen={() => {}} onToggleSave={() => {}} />);
    expect(StyleSheet.flatten(screen.getByTestId(`job.top.${job.id}`).props.style).flexDirection).toBe(
      'column',
    );
    jest.restoreAllMocks();
    jest
      .spyOn(Dimensions, 'get')
      .mockImplementation(() => ({ width: 360, height: 640, scale: 2, fontScale: 1 }));
    await renderWithProviders(<JobRow job={job} saved={false} onOpen={() => {}} onToggleSave={() => {}} />);
    expect(StyleSheet.flatten(screen.getByTestId(`job.top.${job.id}`).props.style).flexDirection).toBe('row');
  });

  it('keeps the card, open, title, save, logo and verified testIDs the screens and flows rely on', async () => {
    await renderWithProviders(<JobRow job={job} saved={false} onOpen={() => {}} onToggleSave={() => {}} />);
    for (const id of [
      'job.card.n1',
      'job.open.n1',
      'job.title.n1',
      'job.save.n1',
      'job.logo.n1',
      'job.verified.n1',
    ]) {
      expect(screen.getByTestId(id)).toBeOnTheScreen();
    }
  });

  it('the whole card opens the job and reads as one sentence to a screen reader', async () => {
    const onOpen = jest.fn();
    await renderWithProviders(<JobRow job={job} saved={false} onOpen={onOpen} onToggleSave={() => {}} />);
    const card = screen.getByRole('button', {
      // R3 a11y P2-8: the experience and the place are spoken too.
      // D36: the job has no applicants yet (the fixture's 0), so it carries the early-applicant tag.
      name: 'Staff Nurse at Seed City Multispeciality Hospital, verified hospital, 1–5 yrs, Kolkata, West Bengal, ₹3–4.5 LPA, 52% match, Be an early applicant',
    });
    await fireEvent.press(card);
    expect(onOpen).toHaveBeenCalledWith(job);
  });

  it('is a separate white card: radius 16, faint edge, card shadow, 16-pt side margins and a 12-pt gap', async () => {
    await renderWithProviders(<JobRow job={job} saved={false} onOpen={() => {}} onToggleSave={() => {}} />);
    expect(flat(screen.getByTestId('job.card.n1').props.style)).toMatchObject({
      marginHorizontal: spacing['4'],
      marginBottom: spacing['3'],
    });
    expect(flat(screen.getByTestId('job.open.n1').props.style)).toMatchObject({
      backgroundColor: colors.surface,
      borderRadius: radius.card,
      borderColor: colors.cardEdge,
      boxShadow: shadows.card,
    });
    // The D32 hairline between rows is gone: cards have their own edges (client #4).
    expect(screen.queryByTestId('job.separator.n1')).toBeNull();
  });

  it('website order and sizes: hospital 12 semibold, location, role 14 semibold, specialty 12 muted', async () => {
    await renderWithProviders(<JobRow job={job} saved={false} onOpen={() => {}} onToggleSave={() => {}} />);
    const hospital = screen.getByText('Seed City Multispeciality Hospital');
    expect(flat(hospital.props.style)).toMatchObject({ fontSize: 12, fontFamily: 'Inter_600SemiBold' });
    expect(hospital).toHaveProp('numberOfLines', 2);
    expect(screen.getByText('Kolkata, West Bengal')).toBeOnTheScreen();
    const role = screen.getByTestId('job.title.n1');
    expect(role).toHaveTextContent('Staff Nurse');
    expect(flat(role.props.style)).toMatchObject({ fontSize: 14, fontFamily: 'Inter_600SemiBold' });
    const specialty = screen.getByText('Nursing');
    expect(flat(specialty.props.style)).toMatchObject({ fontSize: 12, color: colors.mutedForeground });
  });

  it('type, experience and salary are outlined tinted pills; salary in tabular digits', async () => {
    await renderWithProviders(<JobRow job={job} saved={false} onOpen={() => {}} onToggleSave={() => {}} />);
    for (const [id, text] of [
      ['job.type.n1', 'Full-time'],
      ['job.exp.n1', '1–5 yrs'],
      ['job.salary.n1', '₹3–4.5 LPA'],
    ] as const) {
      const pill = screen.getByTestId(id);
      expect(pill).toHaveTextContent(text);
      const s = flat(pill.props.style);
      expect(s.borderRadius).toBe(radius.full);
      expect(s.borderWidth).toBe(1);
      expect(s.backgroundColor).toBeDefined();
    }
    expect(flat(screen.getByText('₹3–4.5 LPA').props.style)).toMatchObject({ fontVariant: ['tabular-nums'] });
  });

  // D36 item 12 (client 2026-12-20): no "View Details" button; the whole card opens the job, and the card is shorter
  // (no rule above the bottom row, tighter gaps) so three or more fit on a phone screen.
  it('bottom row: "Today" left and the match ring right; no "View Details" button and no rule above it', async () => {
    await renderWithProviders(<JobRow job={job} saved={false} onOpen={() => {}} onToggleSave={() => {}} />);
    expect(screen.getByText('Today')).toBeOnTheScreen();
    const ring = screen.getByTestId('job.match.n1');
    expect(ring.props.accessibilityLabel).toBe('52% match');
    // Review 2026-12-19: 36 pt was cramped around "100%"; 40 pt gives the number room.
    expect(flat(ring.props.style).width).toBe(40);
    expect(screen.queryByTestId('job.details.n1')).toBeNull();
    expect(screen.queryByText('View Details')).toBeNull();
    const bottom = flat(screen.getByTestId('job.bottom.n1').props.style);
    expect(bottom.borderTopWidth).toBeUndefined();
    expect(bottom.marginTop).toBeLessThanOrEqual(spacing['3']);
  });

  // D36 item 14: the job page's applicant count on the card, and a green "Be an early applicant" tag on quiet jobs.
  it('shows how many people applied; fewer than 10 applicants earns the green "Be an early applicant" tag', async () => {
    await renderWithProviders(
      <JobRow job={{ ...job, applicants: 3 }} saved={false} onOpen={() => {}} onToggleSave={() => {}} />,
    );
    expect(screen.getByTestId('job.applicants.n1')).toHaveTextContent('3 people have already applied');
    const early = screen.getByTestId('job.early.n1');
    expect(early).toHaveTextContent('Be an early applicant');
    expect(flat(early.props.style).backgroundColor).toBe(colors.successSoft);
    expect(screen.getByRole('button', { name: /Be an early applicant/ })).toBeOnTheScreen();
  });

  // Phone check 2026-12-20 (D36 item 12): cards were ~215 pt, so only 2.5 fit. The age and the applicant count share one
  // line, the card is 12 pt tall at top and bottom (16 at the sides) and the pills are slimmer.
  it('a shorter card: age and applicants on one line, 12-pt top and bottom padding, slim pills', async () => {
    await renderWithProviders(
      <JobRow job={{ ...job, applicants: 3 }} saved={false} onOpen={() => {}} onToggleSave={() => {}} />,
    );
    const meta = screen.getByTestId('job.meta.n1');
    expect(flat(meta.props.style)).toMatchObject({ flexDirection: 'row' });
    expect(within(meta).getByText('Today')).toBeOnTheScreen();
    expect(within(meta).getByTestId('job.applicants.n1')).toHaveProp('numberOfLines', 1);
    expect(flat(screen.getByTestId('job.open.n1').props.style)).toMatchObject({ paddingVertical: 12 });
    expect(flat(screen.getByTestId('job.type.n1').props.style)).toMatchObject({ paddingVertical: 2 });
  });

  // Phone check 2026-12-20: after a long hospital name "Verified" took a line of its own; it sits by the place now.
  it('the Verified badge sits on the location line, not after the hospital name', async () => {
    await renderWithProviders(<JobRow job={job} saved={false} onOpen={() => {}} onToggleSave={() => {}} />);
    const place = screen.getByTestId('job.place.n1');
    expect(within(place).getByTestId('job.verified.n1')).toBeOnTheScreen();
    expect(within(place).getByText(job.location as string)).toBeOnTheScreen();
  });

  it('a busy job (10+ applicants) has the count but no early tag; an unknown count shows neither', async () => {
    await renderWithProviders(
      <JobRow job={{ ...job, applicants: 12 }} saved={false} onOpen={() => {}} onToggleSave={() => {}} />,
    );
    expect(screen.getByTestId('job.applicants.n1')).toHaveTextContent('12 people have already applied');
    expect(screen.queryByTestId('job.early.n1')).toBeNull();
    await renderWithProviders(
      <JobRow job={{ ...job, applicants: null }} saved={false} onOpen={() => {}} onToggleSave={() => {}} />,
    );
    expect(screen.queryByTestId('job.applicants.n1')).toBeNull();
    expect(screen.queryByTestId('job.early.n1')).toBeNull();
  });

  it('one applicant: "1 person has already applied"', async () => {
    await renderWithProviders(
      <JobRow job={{ ...job, applicants: 1 }} saved={false} onOpen={() => {}} onToggleSave={() => {}} />,
    );
    expect(screen.getByTestId('job.applicants.n1')).toHaveTextContent('1 person has already applied');
  });

  // D36 item 20: the hospital's shift and sub-speciality, when filled in.
  it('shows the shift as a pill and the sub-speciality after the specialty, when the hospital filled them in', async () => {
    await renderWithProviders(
      <JobRow
        job={{ ...job, shift: 'Night shift', subSpecialty: 'Neonatal ICU' }}
        saved={false}
        onOpen={() => {}}
        onToggleSave={() => {}}
      />,
    );
    expect(screen.getByTestId('job.shift.n1')).toHaveTextContent('Night shift');
    expect(screen.getByTestId('job.specialty.n1')).toHaveTextContent('Nursing · Neonatal ICU');
  });

  it('no shift pill and only the specialty when they are empty', async () => {
    await renderWithProviders(
      <JobRow
        job={{ ...job, shift: null, subSpecialty: null }}
        saved={false}
        onOpen={() => {}}
        onToggleSave={() => {}}
      />,
    );
    expect(screen.queryByTestId('job.shift.n1')).toBeNull();
    expect(screen.getByTestId('job.specialty.n1')).toHaveTextContent(/^Nursing$/);
  });

  it('no ring when there is no score (guest)', async () => {
    await renderWithProviders(
      <JobRow job={{ ...job, matchPercent: null }} saved={false} onOpen={() => {}} onToggleSave={() => {}} />,
    );
    expect(screen.queryByTestId('job.match.n1')).toBeNull();
    expect(screen.getByText('Today')).toBeOnTheScreen();
  });

  // Bug (2026-12-19): the backend never updates postedDays (always 0), so the age comes from postedOn.
  it('the age comes from postedOn, not the stale postedDays the backend leaves at 0', async () => {
    await renderWithProviders(
      <JobRow
        job={{ ...job, postedDays: 0, postedOn: new Date(Date.now() - 3 * 86_400_000).toISOString() }}
        saved={false}
        onOpen={() => {}}
        onToggleSave={() => {}}
      />,
    );
    expect(screen.getByText('3d ago')).toBeOnTheScreen();
  });

  it('older jobs say "3d ago" like the website', async () => {
    await renderWithProviders(
      <JobRow job={{ ...job, postedDays: 3 }} saved={false} onOpen={() => {}} onToggleSave={() => {}} />,
    );
    expect(screen.getByText('3d ago')).toBeOnTheScreen();
  });

  it('the bookmark is a separate 44-pt target with a light haptic, not nested in the card button', async () => {
    const onToggleSave = jest.fn();
    await renderWithProviders(
      <JobRow job={job} saved={false} onOpen={() => {}} onToggleSave={onToggleSave} />,
    );
    const save = screen.getByRole('button', { name: 'Save job' });
    await fireEvent.press(save);
    expect(onToggleSave).toHaveBeenCalledWith(job);
    expect(haptic).toHaveBeenCalledWith('light');
    const s = flat(save.props.style);
    expect(s.width).toBeGreaterThanOrEqual(44);
    expect(s.height).toBeGreaterThanOrEqual(44);
  });

  it('saved: the bookmark says so and is filled', async () => {
    await renderWithProviders(<JobRow job={job} saved onOpen={() => {}} onToggleSave={() => {}} />);
    expect(screen.getByRole('button', { name: 'Remove from saved jobs' }).props.accessibilityState).toEqual({
      selected: true,
      disabled: false,
    });
  });

  it('a hospital without a logo gets the website building icon, not initials', async () => {
    await renderWithProviders(<JobRow job={job} saved={false} onOpen={() => {}} onToggleSave={() => {}} />);
    expect(screen.getByTestId(`job.logo.${job.id}.icon`)).toBeOnTheScreen();
    expect(screen.queryByText('SC')).toBeNull();
  });
});

// Review of the D36 build (2026-12-20, UX #3): after applying, the app goes back to Search, where the same job was
// still offered as "Be an early applicant". A job the user applied to is marked "Applied" instead.
describe('JobRow: applied marker', () => {
  afterEach(() => resetSessionForTests());
  const quiet = makeJob({ id: 'q1', applicants: 2, postedOn: null });

  it('shows "Applied" (and no early-applicant tag) on a job the signed-in user applied to', async () => {
    installApplicationsBackend({ apps: [application({ id: 'app-1', jobId: 'q1' })] });
    useSession.setState({ status: 'signedIn', user: null });
    await renderWithProviders(<JobRow job={quiet} saved={false} onOpen={() => {}} onToggleSave={() => {}} />);
    expect(await screen.findByTestId('job.applied.q1')).toHaveTextContent('Applied');
    expect(screen.queryByTestId('job.early.q1')).toBeNull();
    expect(screen.getByTestId('job.open.q1').props.accessibilityLabel).toContain('Applied');
  });

  it('keeps the early-applicant tag for a guest', async () => {
    useSession.setState({ status: 'signedOut', user: null });
    await renderWithProviders(<JobRow job={quiet} saved={false} onOpen={() => {}} onToggleSave={() => {}} />);
    expect(screen.getByTestId('job.early.q1')).toBeTruthy();
    expect(screen.queryByTestId('job.applied.q1')).toBeNull();
  });
});
