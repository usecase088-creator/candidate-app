const NBSP = ' ';

/**
 * "Hospital · Place" (website applications.tsx:259-261, jobs.$jobId.tsx:105). The spaces on both sides of the dot are
 * no-break, so the dot always sits between the last hospital word and the first place word: it never ends a line
 * ("Centre ·" / "Radiology", review D35) or starts one. Everything else wraps normally: gluing the whole place to the
 * hospital (round 2-3) pushed whole names down and, at large text, split words mid-way (round 4).
 */
export function hospitalLine(hospital: string, place?: string | null): string {
  const where = place?.trim();
  if (!where) return hospital;
  return `${hospital}${NBSP}·${NBSP}${where}`;
}
