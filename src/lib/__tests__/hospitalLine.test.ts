import { hospitalLine } from '../hospitalLine';

const NBSP = '\u00A0';

describe('hospitalLine', () => {
  // Review D35 (#11): "Seed Valley Care Centre ·" then "Radiology" on the next line left the dot dangling. The dot is
  // glued to the word on each side, so it never ends or starts a line.
  it('glues the dot to the word on each side, so it never ends or starts a line', () => {
    expect(hospitalLine('Seed City Hospital', 'Kolkata')).toBe(`Seed City Hospital${NBSP}·${NBSP}Kolkata`);
  });

  it('only those two words are glued: the hospital and the place still wrap normally (round 4)', () => {
    const line = hospitalLine('Seed Valley Care Centre', 'Radiology');
    expect(line).toBe(`Seed Valley Care Centre${NBSP}·${NBSP}Radiology`);
    expect(line.split(NBSP)).toHaveLength(3);
    expect(hospitalLine('Seed City Hospital', 'General Medicine')).toBe(
      `Seed City Hospital${NBSP}·${NBSP}General Medicine`,
    );
    expect(hospitalLine('Seed Hospital', 'Bengaluru, Karnataka')).toBe(
      `Seed Hospital${NBSP}·${NBSP}Bengaluru, Karnataka`,
    );
  });

  it('is only the hospital when there is no place', () => {
    expect(hospitalLine('Seed City Hospital', '')).toBe('Seed City Hospital');
    expect(hospitalLine('Seed City Hospital', null)).toBe('Seed City Hospital');
    expect(hospitalLine('Seed City Hospital', '  ')).toBe('Seed City Hospital');
  });
});
