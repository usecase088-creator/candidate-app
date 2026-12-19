import { hospitalLine } from '../hospitalLine';

const NBSP = '\u00A0';

describe('hospitalLine', () => {
  // Review D35 (#11): "Seed Valley Care Centre ·" then "Radiology" on the next line left the dot dangling, so the dot is
  // glued to the place: it never ends a line. Large-text pass on the phone (2026-12-20): gluing it to the hospital too
  // made "Hospital · Kolkata" one unbreakable chunk, wider than the line at font scale 2, and Android split it
  // mid-word ("Multispeciality H / ospital"). A normal space before the dot lets the place move down whole.
  it('glues the dot to the place only, so it never ends a line and never fuses the hospital to the place', () => {
    expect(hospitalLine('Seed City Hospital', 'Kolkata')).toBe(`Seed City Hospital ·${NBSP}Kolkata`);
  });

  it('the hospital and the place still wrap normally', () => {
    expect(hospitalLine('Seed Valley Care Centre', 'Radiology')).toBe(`Seed Valley Care Centre ·${NBSP}Radiology`);
    expect(hospitalLine('Seed City Hospital', 'General Medicine')).toBe(`Seed City Hospital ·${NBSP}General Medicine`);
    expect(hospitalLine('Seed Hospital', 'Bengaluru, Karnataka')).toBe(`Seed Hospital ·${NBSP}Bengaluru, Karnataka`);
  });

  it('is only the hospital when there is no place', () => {
    expect(hospitalLine('Seed City Hospital', '')).toBe('Seed City Hospital');
    expect(hospitalLine('Seed City Hospital', null)).toBe('Seed City Hospital');
    expect(hospitalLine('Seed City Hospital', '  ')).toBe('Seed City Hospital');
  });
});
