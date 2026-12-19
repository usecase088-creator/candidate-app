// D36 item 14 (client 2026-12-20): the job page's applicant count on the job cards, and a green "Be an early
// applicant" tag on quiet jobs. `applicants` is the backend's application count (formatJob `_count.applications`).

/**
 * Fewer applicants than this earns the tag. Ten is the client's "few": on a list of up to 50 jobs most new posts
 * qualify for a few days, then the tag goes once interest builds. One constant, easy to change.
 */
export const EARLY_APPLICANT_MAX = 10;

/** True when the count is known and below the threshold (no count from the server: no tag). */
export function isEarlyApplicantJob(applicants: number | null | undefined): boolean {
  return applicants != null && applicants >= 0 && applicants < EARLY_APPLICANT_MAX;
}

/** The website's job-page wording without its emoji (website: "X people have already applied"). Null for none. */
export function applicantsText(applicants: number | null | undefined): string | null {
  if (!applicants || applicants <= 0) return null;
  return `${applicants} ${applicants === 1 ? 'person has' : 'people have'} already applied`;
}
