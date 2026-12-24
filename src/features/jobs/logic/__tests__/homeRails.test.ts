// Client-eye review 2026-12-25: two hospitals with one role each read as filler ("1 open role" twice). The rail
// shows only when there is something to compare: three or more hospitals, or one with at least two open roles.
import type { Job } from '@/api/schemas/jobs';
import { publicJob } from '@/test/fixtures/jobs';

import { popularRoles, topHospitals } from '../homeRails';

const job = (over: Partial<Job>): Job => ({ ...(publicJob as unknown as Job), tags: [], ...over });
const at = (hospitalId: string, id: string, over: Partial<Job> = {}) =>
  job({ id, hospitalId, hospital: `Hospital ${hospitalId}`, hospitalLogoUrl: null, hospitalVerified: false, ...over });

describe('topHospitals', () => {
  it('one hospital: nothing', () => {
    expect(topHospitals([at('a', '1'), at('a', '2')])).toEqual([]);
  });

  it('two hospitals with one role each: nothing (it looked like filler)', () => {
    expect(topHospitals([at('a', '1'), at('b', '2')])).toEqual([]);
  });

  it('two hospitals, one with two open roles: shown, most roles first', () => {
    const out = topHospitals([at('b', '2'), at('a', '1'), at('a', '3')]);
    expect(out.map((h) => [h.id, h.openJobs])).toEqual([
      ['a', 2],
      ['b', 1],
    ]);
  });

  it('three hospitals with one role each: shown (enough to compare)', () => {
    expect(topHospitals([at('a', '1'), at('b', '2'), at('c', '3')]).map((h) => h.id)).toEqual(['a', 'b', 'c']);
  });

  it('keeps the first logo and any verified flag seen, at most `limit` hospitals', () => {
    const out = topHospitals(
      [
        at('a', '1', { hospitalLogoUrl: null, hospitalVerified: false }),
        at('a', '2', { hospitalLogoUrl: 'https://x/a.png', hospitalVerified: true }),
        at('b', '3'),
        at('c', '4'),
      ],
      2,
    );
    expect(out).toHaveLength(2);
    expect(out[0]).toMatchObject({ id: 'a', logoUrl: 'https://x/a.png', verified: true, openJobs: 2 });
  });
});

describe('popularRoles', () => {
  it('the roles with the most jobs, at most three', () => {
    const jobs = [
      job({ id: '1', role: 'Staff Nurse' }),
      job({ id: '2', role: 'Staff Nurse' }),
      job({ id: '3', role: 'Cardiologist' }),
      job({ id: '4', role: 'Dentist' }),
      job({ id: '5', role: 'Pharmacist' }),
    ];
    expect(popularRoles(jobs)).toEqual(['Staff Nurse', 'Cardiologist', 'Dentist']);
  });
});
