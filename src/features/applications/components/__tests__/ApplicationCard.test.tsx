import { StyleSheet } from 'react-native';

import { ApplicationSchema } from '@/api/schemas/applications';
import {
  applied,
  documentsRequested,
  interviewVirtual,
  joiningConfirmed,
  offerSent,
  rejected,
} from '@/test/fixtures/applications';
import { colors } from '@/theme/tokens';
import { fireEvent, renderWithProviders, screen, within } from '@/test/render';

import { ApplicationCard } from '../ApplicationCard';
import { ProgressSegments } from '../ProgressSegments';
import { StatusPill } from '../StatusPill';
import { VerticalTimeline } from '../VerticalTimeline';

const parse = (a: unknown) => ApplicationSchema.parse(a);
const flat = (s: unknown) => StyleSheet.flatten(s as never) ?? {};

describe('StatusPill', () => {
  it.each([
    ['Applied', 'Applied'],
    ['InterviewScheduled', 'Interview Scheduled'],
    ['AdditionalDocumentsRequired', 'Additional Docs Required'],
    ['New', 'Applied'],
    ['Contacted', 'Offer Sent'],
  ])('%s reads "%s"', async (status, label) => {
    await renderWithProviders(<StatusPill testID="p" status={status} />);
    expect(screen.getByTestId('p')).toHaveTextContent(label);
  });

  // Raj 2026-12-12: the website colours (lib/applicationStatus.ts statusPillClass) replace D32's colour-by-need.
  it('uses the website colours: interview indigo, documents amber, offer green, reviewed sky, applied muted, closed red', async () => {
    const tones: [string, string, string][] = [
      ['InterviewScheduled', colors.indigoSoft, colors.indigoText],
      ['InterviewAccepted', colors.indigoSoft, colors.indigoText],
      ['DocumentsRequested', colors.amberSoft, colors.amberText],
      ['OfferSent', colors.successSoft, colors.successText],
      ['Joined', colors.successSoft, colors.successText],
      ['Reviewed', colors.skySoft, colors.skyText],
      ['Applied', colors.muted, colors.foreground],
      ['OnHold', colors.muted, colors.mutedForeground],
      ['Rejected', colors.destructiveSoft, colors.errorText],
    ];
    for (const [status, bg, fg] of tones) {
      const { unmount } = await renderWithProviders(<StatusPill testID="p" status={status} />);
      expect(flat(screen.getByTestId('p.pill').props.style).backgroundColor).toBe(bg);
      expect(flat(screen.getByTestId('p.pill.label').props.style).color).toBe(fg);
      await unmount();
    }
  });

  it('is announced as the status', async () => {
    await renderWithProviders(<StatusPill testID="p" status="OfferSent" />);
    expect(screen.getByLabelText('Status: Offer Sent')).toBeOnTheScreen();
  });
});

describe('ProgressSegments', () => {
  // Client review 2026-12-12: the website's five small numbered dots joined by thin lines (no caption; the pill says
  // the status). Steps still to come are outlined in the light border colour, their number stays readable.
  it('numbers the five steps, fills them up to the current one, and says it in words for screen readers', async () => {
    await renderWithProviders(<ProgressSegments testID="t" status="DocumentsRequested" />);
    expect(screen.getByLabelText('Progress: step 4 of 5, Documents')).toBeOnTheScreen();
    expect(screen.queryByText('Step 4 of 5')).not.toBeOnTheScreen();
    for (let i = 0; i < 5; i++) {
      expect(within(screen.getByTestId(`t.segment.${i}`)).getByText(String(i + 1))).toBeOnTheScreen();
    }
    expect(flat(screen.getByTestId('t.segment.3').props.style).backgroundColor).toBe(colors.amberSolid);
    const todo = flat(screen.getByTestId('t.segment.4').props.style);
    expect(todo.backgroundColor).toBe(colors.surface);
    expect(todo.borderColor).toBe(colors.border);
    expect(flat(screen.getByTestId('t.segment.3').props.style).width).toBe(20);
    // R3 #12: a progress bar with a value, like CompletenessRing and MatchRing.
    const bar = screen.getByTestId('t');
    expect(bar.props.accessibilityRole).toBe('progressbar');
    expect(bar.props.accessibilityValue).toEqual({ min: 0, max: 5, now: 4 });
  });

  // Round 2 review (s31, s32): website Timeline colours a done "Documents" dot amber-600 and a done "Offer & Joining"
  // dot emerald-600 (applications.tsx:329-337); the first three stay brand.
  it('done Documents is amber and done Offer & Joining is emerald, like the website', async () => {
    await renderWithProviders(<ProgressSegments testID="t" status="OfferSent" />);
    expect(flat(screen.getByTestId('t.segment.2').props.style).backgroundColor).toBe(colors.brand);
    expect(flat(screen.getByTestId('t.segment.3').props.style).backgroundColor).toBe(colors.amberSolid);
    expect(flat(screen.getByTestId('t.segment.4').props.style).backgroundColor).toBe(colors.emeraldSolid);
  });

  // Review D35 (s31): the numbers alone meant nothing. Each dot has a tiny stage name under it (the website shows the
  // names beside the dots on wide screens), short enough for five columns at 320 pt.
  it('names each stage under its dot', async () => {
    await renderWithProviders(<ProgressSegments testID="t" status="Applied" />);
    ['Applied', 'Reviewed', 'Interview', 'Docs', 'Offer'].forEach((name, i) => {
      expect(within(screen.getByTestId(`t.step.${i}`)).getByText(name)).toBeOnTheScreen();
    });
  });

  // Found on the phone (2026-12-20, 320 pt, font scale 2): "Review…" and "Intervi…". Each name shrinks a little to fit
  // its column instead of being cut, never below 70% of its size.
  it('stage names shrink to fit their column instead of being cut off', async () => {
    await renderWithProviders(<ProgressSegments testID="t" status="Applied" />);
    for (const name of ['Applied', 'Reviewed', 'Interview', 'Docs', 'Offer']) {
      const label = screen.getByText(name);
      expect(label.props.numberOfLines).toBe(1);
      expect(label.props.adjustsFontSizeToFit).toBe(true);
      expect(label.props.minimumFontScale).toBeGreaterThanOrEqual(0.7);
    }
  });

  it('a rejection is a tinted red box with the website sentence (website applications.tsx:314-319)', async () => {
    await renderWithProviders(<ProgressSegments testID="t" status="Rejected" />);
    expect(screen.getByText('Application closed by recruiter')).toBeOnTheScreen();
    const box = flat(screen.getByTestId('t').props.style);
    expect(box.backgroundColor).toBe(colors.destructiveSoft);
    expect(box.borderColor).toBe(colors.destructiveEdge);
  });

  it('a rejection shows the website sentence instead of the bar', async () => {
    await renderWithProviders(<ProgressSegments testID="t" status="Rejected" />);
    expect(screen.getByText('Application closed by recruiter')).toBeOnTheScreen();
    expect(screen.queryByTestId('t.segment.0')).not.toBeOnTheScreen();
  });

  it('a closed job shows the closed sentence', async () => {
    await renderWithProviders(<ProgressSegments testID="t" status="JobClosed" />);
    expect(
      screen.getByText(
        'This job posting has been closed. You are no longer in the active pipeline for this role.',
      ),
    ).toBeOnTheScreen();
  });
});

describe('VerticalTimeline', () => {
  const show = (row: unknown) =>
    renderWithProviders(<VerticalTimeline testID="vt" application={parse(row)} />);

  it('lists the five stages with the current one marked and the last update under it', async () => {
    await show(interviewVirtual);
    for (const [i, name] of ['Applied', 'Reviewed', 'Interview', 'Documents', 'Offer & Joining'].entries()) {
      expect(within(screen.getByTestId(`vt.row.${i}`)).getByText(name)).toBeOnTheScreen();
    }
    expect(screen.getByText('Status updated to Interview Scheduled')).toBeOnTheScreen();
  });

  it('R3 #12 / a11y P2-10: each stage is one spoken element with its state and date; no ignored container label', async () => {
    await show(interviewVirtual);
    expect(screen.getByTestId('vt').props.accessibilityLabel).toBeUndefined();
    const row = (i: number) => screen.getByTestId(`vt.row.${i}`);
    expect(row(0).props.accessible).toBe(true);
    expect(row(0).props.accessibilityLabel).toBe('Applied, done, 21 Oct 2026');
    // D36 item 19: the Reviewed step now carries its reviewedAt date (the fixture has one); it was undated before.
    expect(row(1).props.accessibilityLabel).toBe('Reviewed, done, 23 Oct 2026');
    expect(row(2).props.accessibilityLabel).toBe(
      'Interview, current stage, Scheduled for 30 Oct 2026, 7:30 pm. Status updated to Interview Scheduled',
    );
    expect(row(2).props.accessibilityState).toMatchObject({ selected: true });
    expect(row(4).props.accessibilityLabel).toBe('Offer & Joining, not reached');
    expect(row(4).props.accessibilityState).toMatchObject({ disabled: true });
  });

  it('the terminal stage of a closed application is one spoken element with the sentence and the note', async () => {
    await show(rejected);
    const terminal = screen.getByTestId('vt.terminal');
    expect(terminal.props.accessible).toBe(true);
    expect(terminal.props.accessibilityLabel).toBe(
      'Application closed by recruiter. The position has been filled.',
    );
  });

  // Client review 2026-12-12: an undated stage ("Reviewed") left an empty gap; rows are 40 pt with a 12-pt gap.
  it('the rail is continuous (2-pt gap at the nodes) and every non-last row is at least 40 pt', async () => {
    await show(interviewVirtual);
    for (let i = 0; i < 4; i++) {
      const rail = flat(screen.getByTestId(`vt.rail.${i}`).props.style);
      expect(rail.marginVertical).toBe(2);
      expect(rail.width).toBe(2);
      expect(flat(screen.getByTestId(`vt.row.${i}`).props.style).minHeight).toBe(40);
    }
    expect(screen.queryByTestId('vt.rail.4')).not.toBeOnTheScreen();
  });

  // Round 2 review (s33): the current node was brand blue while the pill and panel are indigo. It wears the status
  // colour (D34 website colours: indigo interview, amber documents, emerald offer) with a soft halo; brand otherwise.
  it('the current node is the status colour with a soft halo', async () => {
    await show(interviewVirtual);
    const node = flat(screen.getByTestId('vt.node.2').props.style);
    expect(node.backgroundColor).toBe(colors.indigoSolid);
    expect(node.borderColor).toBe(colors.indigoSoft);
  });

  it('a stage without a status colour keeps the brand current node', async () => {
    await show(applied);
    const node = flat(screen.getByTestId('vt.node.0').props.style);
    expect(node.backgroundColor).toBe(colors.brand);
    expect(node.borderColor).toBe(colors.brandSoft);
  });

  // Review D35 (#7): the list dots and the detail timeline speak one language: done Documents amber, done Offer emerald.
  it('done nodes use the same colours as the list dots', async () => {
    await show(joiningConfirmed);
    expect(flat(screen.getByTestId('vt.node.2').props.style).backgroundColor).toBe(colors.brand);
    expect(flat(screen.getByTestId('vt.node.3').props.style).backgroundColor).toBe(colors.amberSolid);
  });

  it('shows the dates the data has: applied on, interview, joining', async () => {
    await show(interviewVirtual);
    expect(screen.getByText('21 Oct 2026')).toBeOnTheScreen();
    expect(screen.getByText('Scheduled for 30 Oct 2026, 7:30 pm')).toBeOnTheScreen();
    await show(joiningConfirmed);
    expect(screen.getByText('Joining 26 Nov 2026')).toBeOnTheScreen();
  });

  it('a rejection stops the rail at a red closed node with the website sentence and the hospital note', async () => {
    await show(rejected);
    expect(screen.getByText('Application closed by recruiter')).toBeOnTheScreen();
    expect(screen.getByText('The position has been filled.')).toBeOnTheScreen();
    expect(screen.getByTestId('vt.terminal')).toBeOnTheScreen();
    expect(screen.queryByTestId('vt.row.2')).not.toBeOnTheScreen();
  });
});

describe('ApplicationCard', () => {
  const render = (row: unknown, onPress = jest.fn()) =>
    renderWithProviders(<ApplicationCard application={parse(row)} onPress={onPress} />);

  it('shows role, hospital · city, applied date in India format, status, steps and the last update', async () => {
    await render(applied);
    expect(screen.getByText('ICU Nurse')).toBeOnTheScreen();
    expect(screen.getByText('Seed City Multispeciality Hospital ·\u00A0Kolkata')).toBeOnTheScreen();
    expect(screen.getByText('Applied 25 Oct 2026')).toBeOnTheScreen();
    // R3 a11y P2-8: the applied line may wrap (it was cut through the date at large text).
    expect(screen.getByText('Applied 25 Oct 2026').props.numberOfLines).toBeUndefined();
    expect(screen.getByLabelText('Status: Applied')).toBeOnTheScreen();
    expect(screen.getByLabelText('Progress: step 1 of 5, Applied')).toBeOnTheScreen();
    expect(screen.getByText('Application received by hospital')).toBeOnTheScreen();
  });

  // Round 2 review (s31, s32): only the Applied card had a line under the dots, so the bare 1-5 dots went unexplained.
  // The website shows the last update on every card (applications.tsx:278-281), with a briefcase icon.
  it('shows the last update under the dots on every card, like the website', async () => {
    await render(interviewVirtual);
    expect(screen.getByLabelText('Status: Interview Scheduled')).toBeOnTheScreen();
    expect(screen.getByText('Status updated to Interview Scheduled')).toBeOnTheScreen();
    expect(screen.getByTestId(`application.row.${interviewVirtual.id}.update.icon`)).toBeOnTheScreen();
  });

  it('a closed job says it once (the bar sentence), not twice', async () => {
    await render({ ...applied, status: 'JobClosed' });
    expect(
      screen.getByText(
        'This job posting has been closed. You are no longer in the active pipeline for this role.',
      ),
    ).toBeOnTheScreen();
    expect(screen.queryByText('This job posting has been closed by the recruiter')).not.toBeOnTheScreen();
  });

  it('the whole card opens the application, and says what it is for a screen reader', async () => {
    const onPress = jest.fn();
    await render(offerSent, onPress);
    const card = screen.getByTestId(`application.row.${offerSent.id}`);
    expect(card.props.accessibilityRole).toBe('button');
    // R3 a11y P2-13: names the action and the applied date (was "Action needed." with no word on what).
    expect(card.props.accessibilityLabel).toBe(
      'Anaesthetist at Seed Valley Care Centre, Offer Sent. Offer letter received: accept or reject. Applied 13 Oct 2026.',
    );
    await fireEvent.press(card);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('says what needs an answer in a compact action row at the bottom of the card, in the status colour', async () => {
    await render(interviewVirtual);
    expect(screen.getByText('Respond to your interview invitation')).toBeOnTheScreen();
    const row = screen.getByTestId(`application.row.${interviewVirtual.id}.action`);
    expect(flat(row.props.style).backgroundColor).toBe(colors.indigoSoft);
    expect(flat(row.props.style).minHeight).toBe(32);
    expect(screen.getByTestId(`application.row.${interviewVirtual.id}.action.chevron`)).toBeOnTheScreen();
  });

  it('has no action row when nothing is waiting on the candidate', async () => {
    await render(applied);
    expect(screen.queryByTestId(`application.row.${applied.id}.action`)).not.toBeOnTheScreen();
  });

  it.each([
    [documentsRequested, 'Documents requested: upload them'],
    [offerSent, 'Offer letter received: accept or reject'],
  ])('action hint %#', async (row, hint) => {
    await render(row);
    expect(screen.getByText(hint)).toBeOnTheScreen();
  });

  it('has no action hint when nothing is waiting on the candidate', async () => {
    await render(rejected);
    expect(screen.queryByText(/Action needed|Respond|requested:|received:/)).not.toBeOnTheScreen();
  });

  it('a joining date is shown', async () => {
    await render(joiningConfirmed);
    expect(screen.getByText('Joining on 26 Nov 2026')).toBeOnTheScreen();
    // Review D35 (#22): an icon in front, so it lines up with the update line above it.
    expect(screen.getByTestId(`application.row.${joiningConfirmed.id}.joining.icon`)).toBeOnTheScreen();
  });

  // Round 2 review (s30-s32): the pill shared a wrapping row with "Applied <date>", so cards differed and an Applied
  // card read "Applied Applied 7 Dec". Now one fixed layout: the date on its own line with a calendar icon (website
  // applications.tsx:263-265) and the pill on the right of that line; a chevron at the top right.
  it('is compact: date with a calendar icon on the left, pill on the right, chevron at the top right', async () => {
    await render(applied);
    const id = `application.row.${applied.id}`;
    const meta = within(screen.getByTestId(`${id}.meta`));
    expect(meta.getByText('Applied 25 Oct 2026')).toBeOnTheScreen();
    expect(meta.getByTestId(`${id}.applied.icon`)).toBeOnTheScreen();
    expect(meta.getByLabelText('Status: Applied')).toBeOnTheScreen();
    expect(flat(screen.getByTestId(`${id}.meta`).props.style).justifyContent).toBe('space-between');
    expect(screen.getByTestId(`${id}.chevron`)).toBeOnTheScreen();
  });

  // Round 4 review: gluing the city to the hospital split hospital names and, at large text, words. Only the dot is
  // kept on the hospital line; the rest wraps like the website.
  it('keeps the dot with the place and lets the hospital and city wrap like the website', async () => {
    await render(applied);
    const line = screen.getByText(/Seed City Multispeciality Hospital/);
    // The raw string (the text matcher folds a no-break space into a space).
    expect(line.props.children).toBe('Seed City Multispeciality Hospital ·\u00A0Kolkata');
    // Round 3 (x06): at large text 2 lines cut the city off; 3 keep it.
    expect(line.props.numberOfLines).toBe(3);
  });

  it('uses the location when the job has no city', async () => {
    await render({
      ...applied,
      job: { ...(applied.job as object), city: null, location: 'Pune, Maharashtra' },
    });
    expect(screen.getByText(/Seed City Multispeciality Hospital ·.Pune, Maharashtra/)).toBeOnTheScreen();
  });
});
