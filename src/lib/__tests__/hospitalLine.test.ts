import { hospitalLine } from '../hospitalLine';

const NBSP = ' ';

describe('hospitalLine', () => {
  it('keeps the dot on the hospital line so a wrap never starts with "·"', () => {
    expect(hospitalLine('Seed City Hospital', 'Kolkata')).toBe(`Seed City Hospital${NBSP}· Kolkata`);
  });

  it('never glues the place to the hospital, so a long hospital name is not pushed down whole (round 4)', () => {
    const line = hospitalLine('Seed Valley Care Centre', 'Radiology');
    expect(line).toBe(`Seed Valley Care Centre${NBSP}· Radiology`);
    // The only break the line forbids is before the dot.
    expect(line.split(NBSP)).toHaveLength(2);
  });

  it('never makes the place one unbreakable unit, so large text cannot split a word ("Gene / ral", round 4)', () => {
    expect(hospitalLine('Seed City Hospital', 'General Medicine')).toBe(`Seed City Hospital${NBSP}· General Medicine`);
    expect(hospitalLine('Seed Hospital', 'Bengaluru, Karnataka')).toBe(`Seed Hospital${NBSP}· Bengaluru, Karnataka`);
  });

  it('is only the hospital when there is no place', () => {
    expect(hospitalLine('Seed City Hospital', '')).toBe('Seed City Hospital');
    expect(hospitalLine('Seed City Hospital', null)).toBe('Seed City Hospital');
    expect(hospitalLine('Seed City Hospital', '  ')).toBe('Seed City Hospital');
  });
});
