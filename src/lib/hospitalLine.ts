const NBSP = '\u00a0';
/** A place up to this many characters stays in one piece ("Bengaluru, Karnataka", "General Medicine"). */
const SHORT_PLACE = 24;

/**
 * "Hospital · Place" (website applications.tsx:259-261, jobs.$jobId.tsx:105). The place is tied to the hospital's last
 * word with no-break spaces, and a short place is kept whole, so a wrapping line never leaves a lone "Kolkata",
 * "Karnataka" or "Radiology" on the next line (client review rounds 2-3).
 */
export function hospitalLine(hospital: string, place?: string | null): string {
  const where = place?.trim();
  if (!where) return hospital;
  const tied = where.length <= SHORT_PLACE ? where.replace(/ /g, NBSP) : where;
  return `${hospital}${NBSP}·${NBSP}${tied}`;
}
