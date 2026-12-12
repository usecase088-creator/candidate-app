import { hospitalLine } from '../hospitalLine';

describe('hospitalLine', () => {
  it('ties the city to the last word of the hospital with no-break spaces', () => {
    expect(hospitalLine('Seed City Hospital', 'Kolkata')).toBe('Seed City Hospital · Kolkata');
  });

  it('keeps a short place in one piece: "Bengaluru, Karnataka" never leaves "Karnataka" alone', () => {
    expect(hospitalLine('Seed Hospital', 'Bengaluru, Karnataka')).toBe(
      'Seed Hospital\u00a0·\u00a0Bengaluru,\u00a0Karnataka',
    );
    expect(hospitalLine('Seed Valley Care Centre', 'General Medicine')).toBe(
      'Seed Valley Care Centre\u00a0·\u00a0General\u00a0Medicine',
    );
  });

  it('lets a long place wrap normally (only its first word is tied on)', () => {
    const long = 'Institute of Cardiothoracic and Vascular Sciences';
    expect(hospitalLine('Apollo', long)).toBe(`Apollo\u00a0·\u00a0${long}`);
  });

  it('is only the hospital when there is no place', () => {
    expect(hospitalLine('Seed City Hospital', '')).toBe('Seed City Hospital');
    expect(hospitalLine('Seed City Hospital', null)).toBe('Seed City Hospital');
    expect(hospitalLine('Seed City Hospital', '  ')).toBe('Seed City Hospital');
  });
});
