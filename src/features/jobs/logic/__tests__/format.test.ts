import {
  applicantsLine,
  experienceStat,
  formatExp,
  formatLPA,
  htmlToText,
  isHtml,
  jobAgeDays,
  latestFirst,
  postedLabel,
} from '../format';

describe('formatLPA (website lib/format.ts)', () => {
  it.each([
    [0, 0, 'Unpaid / Stipend'],
    [4, 4, '₹4 LPA'],
    [3, 4.5, '₹3–4.5 LPA'],
  ])('%s to %s', (min, max, out) => expect(formatLPA(min, max)).toBe(out));
});

describe('formatExp', () => {
  it.each([
    [2, 2, '2 yr'],
    [1, 5, '1–5 yrs'],
    [0, 0, '0 yr'],
  ])('%s to %s', (min, max, out) => expect(formatExp(min, max)).toBe(out));

  it('shows a dash when the backend has no numbers (the website would print NaN)', () => {
    expect(formatExp(null, undefined)).toBe('—');
  });
});

describe('postedLabel', () => {
  it('Today / {n}d ago, and the lower-case form used in the details header', () => {
    expect(postedLabel(0)).toBe('Today');
    expect(postedLabel(3)).toBe('3d ago');
    expect(postedLabel(0, { sentence: true })).toBe('today');
    expect(postedLabel(3, { sentence: true })).toBe('3d ago');
  });
});

describe('experienceStat (job details side card)', () => {
  it('uses the numbers when either is above 0', () => {
    expect(experienceStat({ experienceMin: 1, experienceMax: 5, experience: 'x' })).toBe('1–5 yrs');
  });
  it('falls back to the free-text experience, then a dash', () => {
    expect(experienceStat({ experienceMin: 0, experienceMax: 0, experience: '2+ years' })).toBe('2+ years');
    expect(experienceStat({ experienceMin: null, experienceMax: null, experience: null })).toBe('—');
    expect(experienceStat({ experienceMin: 0, experienceMax: 0 })).toBe('—');
  });
});

describe('applicantsLine', () => {
  it('hidden at 0, singular at 1, plural above', () => {
    expect(applicantsLine(0)).toBeNull();
    expect(applicantsLine(undefined)).toBeNull();
    expect(applicantsLine(1)).toBe('🧑‍⚕️ 1 person has already applied');
    expect(applicantsLine(7)).toBe('🧑‍⚕️ 7 people have already applied');
  });
});

describe('job description text', () => {
  it('isHtml uses the website test', () => {
    expect(isHtml('<p>Hi</p>')).toBe(true);
    expect(isHtml('Plain text, 5 < 6 and 7 > 3')).toBe(false);
  });

  it('htmlToText keeps paragraphs and bullet points, drops tags and scripts, decodes entities', () => {
    const html =
      '<p>Ward <strong>duty</strong> &amp; rounds</p><ul><li>ICU</li><li>OT</li></ul><script>x()</script>';
    expect(htmlToText(html)).toBe('Ward duty & rounds\n\n• ICU\n• OT');
  });

  it('htmlToText of plain text is the text', () => {
    expect(htmlToText('Just text')).toBe('Just text');
  });
});

// Bug (2026-12-19): the backend sets postedDays to 0 when a job is created and never updates it, so every job showed
// "Today" and the latest-first sort did nothing (the website has the same bug). The age is worked out from postedOn, in
// the phone's local calendar days; postedDays is only the fallback when postedOn is missing or unreadable.
describe('jobAgeDays', () => {
  const now = new Date(2026, 11, 19, 10, 30); // 19 Dec 2026, 10:30 local
  const at = (y: number, m: number, d: number, h = 12) => new Date(y, m, d, h).toISOString();

  it('today is 0, even when posted early this morning', () => {
    expect(jobAgeDays({ postedOn: at(2026, 11, 19, 0), postedDays: 7 }, now)).toBe(0);
  });
  it('yesterday is 1, even when it was only a few hours ago (calendar days, not 24-hour blocks)', () => {
    expect(jobAgeDays({ postedOn: at(2026, 11, 18, 23), postedDays: 0 }, now)).toBe(1);
  });
  it('counts whole calendar days: 3 and 40 days', () => {
    expect(jobAgeDays({ postedOn: at(2026, 11, 16), postedDays: 0 }, now)).toBe(3);
    expect(jobAgeDays({ postedOn: at(2026, 10, 9), postedDays: 0 }, now)).toBe(40);
  });
  it('falls back to postedDays when postedOn is missing or unreadable', () => {
    expect(jobAgeDays({ postedOn: null, postedDays: 5 }, now)).toBe(5);
    expect(jobAgeDays({ postedDays: 2 }, now)).toBe(2);
    expect(jobAgeDays({ postedOn: 'not a date', postedDays: 4 }, now)).toBe(4);
  });
  it('a date in the future (phone clock behind the server) counts as today, never negative', () => {
    expect(jobAgeDays({ postedOn: at(2026, 11, 21), postedDays: 0 }, now)).toBe(0);
  });
});

describe('latestFirst', () => {
  const now = new Date(2026, 11, 19, 10, 30);
  it('sorts by postedOn, newest first, down to the time of day', () => {
    const jobs = [
      { id: 'old', postedOn: '2026-12-01T10:00:00.000Z', postedDays: 0 },
      { id: 'new', postedOn: '2026-12-18T15:00:00.000Z', postedDays: 0 },
      { id: 'mid', postedOn: '2026-12-18T09:00:00.000Z', postedDays: 0 },
    ];
    expect([...jobs].sort(latestFirst(now)).map((j) => j.id)).toEqual(['new', 'mid', 'old']);
  });
  it('a job without postedOn is placed by its postedDays', () => {
    const jobs = [
      { id: 'dated', postedOn: new Date(2026, 11, 15, 12).toISOString(), postedDays: 0 },
      { id: 'undated', postedOn: null, postedDays: 1 },
    ];
    expect([...jobs].sort(latestFirst(now)).map((j) => j.id)).toEqual(['undated', 'dated']);
  });
});
