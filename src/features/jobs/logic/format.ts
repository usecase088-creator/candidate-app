// Display text for jobs. Same output as the website (../job/candidates/src/lib/format.ts, routes/jobs.$jobId.tsx).

type Num = number | null | undefined;

export function formatLPA(min: number, max: number): string {
  if (min === 0 && max === 0) return 'Unpaid / Stipend';
  if (min === max) return `₹${min} LPA`;
  return `₹${min}–${max} LPA`;
}

/** The website prints NaN when the backend has no numbers; the app prints a dash. */
export function formatExp(min: Num, max: Num): string {
  if (min == null || max == null) return '—';
  if (min === max) return `${min} yr`;
  return `${min}–${max} yrs`;
}

/** "Today" / "3d ago"; `sentence` is the details header form: "today" / "3d ago" after "Posted". */
export function postedLabel(days: number, opts?: { sentence?: boolean }): string {
  if (days === 0) return opts?.sentence ? 'today' : 'Today';
  return `${days}d ago`;
}

type Dated = { postedOn?: string | null; postedDays: number };

const DAY_MS = 86_400_000;

const postedTime = (postedOn: string | null | undefined): number | null => {
  if (!postedOn) return null;
  const t = Date.parse(postedOn);
  return Number.isNaN(t) ? null : t;
};

/**
 * Age of a job in the phone's local calendar days (0 = today, 1 = yesterday).
 * The backend's postedDays is set to 0 when a job is created and never updated, so every job read "Today". The age is
 * worked out from postedOn; postedDays is only the fallback when postedOn is missing or unreadable. A future date
 * (phone clock behind the server) counts as today.
 */
export function jobAgeDays(job: Dated, now: Date = new Date()): number {
  const t = postedTime(job.postedOn);
  if (t === null) return Math.max(0, job.postedDays);
  const posted = new Date(t);
  const startOfPosted = new Date(posted.getFullYear(), posted.getMonth(), posted.getDate()).getTime();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  // Math.round absorbs the 23- or 25-hour day of a daylight-saving change.
  return Math.max(0, Math.round((startOfToday - startOfPosted) / DAY_MS));
}

/** Comparator for "Latest roles": newest postedOn first; a job without one is placed by its postedDays. */
export function latestFirst(now: Date = new Date()): (a: Dated, b: Dated) => number {
  const key = (j: Dated) => postedTime(j.postedOn) ?? now.getTime() - Math.max(0, j.postedDays) * DAY_MS;
  return (a, b) => key(b) - key(a);
}

/** Job details "Experience" stat: numbers when either is above 0, else the free text, else a dash. */
export function experienceStat(job: {
  experienceMin?: Num;
  experienceMax?: Num;
  experience?: string | null;
}): string {
  const { experienceMin: min, experienceMax: max } = job;
  if (min != null && max != null && (min > 0 || max > 0)) return formatExp(min, max);
  return job.experience || '—';
}

export function applicantsLine(applicants: Num): string | null {
  if (!applicants || applicants <= 0) return null;
  return `🧑‍⚕️ ${applicants} ${applicants === 1 ? 'person has' : 'people have'} already applied`;
}

/** Website lib/renderHtml.ts. */
export function isHtml(text: string): boolean {
  return /<[a-z][\s\S]*>/i.test(text);
}

const ENTITIES: Record<string, string> = {
  '&nbsp;': ' ',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&amp;': '&',
};

/**
 * Job descriptions can be HTML (the recruiter's editor). The app shows them as plain text with paragraphs and bullet
 * points instead of a WebView: tags are dropped, scripts and styles removed, so nothing from the description can run.
 */
export function htmlToText(html: string): string {
  if (!isHtml(html)) return html;
  return html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h[1-6])>/gi, '\n\n')
    .replace(/<li[^>]*>/gi, '\n• ')
    .replace(/<\/(ul|ol)>/gi, '\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&(nbsp|lt|gt|quot|#39|amp);/g, (m) => ENTITIES[m] ?? m)
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
