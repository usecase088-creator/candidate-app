/**
 * "Hospital · City" (website applications.tsx:259-261). The city is tied to the hospital's last word with no-break
 * spaces, so a wrapping line never leaves the city alone on the next line (round 2 review: "Kolkata" orphaned).
 */
export function hospitalLine(hospital: string, place?: string | null): string {
  const where = place?.trim();
  return where ? `${hospital} · ${where}` : hospital;
}
