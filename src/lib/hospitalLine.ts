const NBSP = ' ';

/**
 * "Hospital · Place" (website applications.tsx:259-261, jobs.$jobId.tsx:105). Only the space before the dot is
 * no-break, so a wrap never starts a line with "·". Everything else wraps normally, as on the website: gluing the
 * place to the hospital (round 2-3) pushed whole hospital names down and, at large text, split words mid-way
 * ("Gene / ral Medicine", client review round 4).
 */
export function hospitalLine(hospital: string, place?: string | null): string {
  const where = place?.trim();
  if (!where) return hospital;
  return `${hospital}${NBSP}· ${where}`;
}
