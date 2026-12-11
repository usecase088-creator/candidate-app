import { hospitalLine } from '../hospitalLine';

describe('hospitalLine', () => {
  it('ties the city to the last word of the hospital with no-break spaces', () => {
    expect(hospitalLine('Seed City Hospital', 'Kolkata')).toBe('Seed City Hospital · Kolkata');
  });

  it('is only the hospital when there is no place', () => {
    expect(hospitalLine('Seed City Hospital', '')).toBe('Seed City Hospital');
    expect(hospitalLine('Seed City Hospital', null)).toBe('Seed City Hospital');
    expect(hospitalLine('Seed City Hospital', '  ')).toBe('Seed City Hospital');
  });
});
