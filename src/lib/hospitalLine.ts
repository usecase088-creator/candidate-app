const NBSP = ' ';

/**
 * "Hospital · Place" (website applications.tsx:259-261, jobs.$jobId.tsx:105). The space after the dot is no-break, so the
 * dot travels with the place and never ends a line ("Centre ·" / "Radiology", review D35). The space before it is a
 * normal one: gluing both sides made "Hospital · Kolkata" one chunk that, at font scale 2, was wider than the line and
 * Android split it mid-word (large-text pass 2026-12-20).
 */
export function hospitalLine(hospital: string, place?: string | null): string {
  const where = place?.trim();
  if (!where) return hospital;
  return `${hospital} ·${NBSP}${where}`;
}
