// Phone test backend (2026-12-20): staging's database was unreachable overnight, so the phone talks to this fake API
// instead. It serves the same MSW test backends the Jest screen tests use (src/test/msw), over real HTTP, on port 3006
// (`adb reverse tcp:3000 tcp:3006`). No database, no network, nothing real is written.
// Run: npm run phone:mock (a long-running jest process, so aliases and TypeScript work as in the tests)
// Not a test: it never finishes on its own; stop the process to end it.
import { createServer, type IncomingMessage } from 'http';
import { getResponse, http, HttpResponse } from 'msw';

import { loginResponse, meResponse } from '@/test/fixtures/auth';
import { applicantMe, seededApplications } from '@/test/fixtures/applications';
import { publicJob } from '@/test/fixtures/jobs';
import { installApplicationsBackend } from '@/test/msw/applications';
import { API } from '@/test/msw/handlers';
import { installJobsBackend } from '@/test/msw/jobs';
import { server } from '@/test/msw/server';

const PORT = 3006;
const DAY = 86_400_000;
const ago = (days: number) => new Date(Date.now() - days * DAY).toISOString();

const ROLES: [string, string, string, string, number, number, string | null, number][] = [
  // role, category, specialty, city, salaryMin, salaryMax, shift, applicants
  ['Staff Nurse', 'Nurses', 'Nursing', 'Kolkata', 3, 4.5, 'Rotational', 4],
  ['ICU Nurse', 'Nurses', 'Critical Care', 'Bengaluru', 4, 6, 'Night', 22],
  ['Emergency Physician', 'Doctors', 'Emergency Medicine', 'Mumbai', 18, 30, 'Rotational', 7],
  ['Consultant Cardiologist', 'Doctors', 'Cardiology', 'Delhi', 40, 60, 'Day', 3],
  ['Pharmacist', 'Pharmacy', 'Clinical Pharmacy', 'Bengaluru', 3.5, 5, 'Day', 15],
  ['Lab Technician', 'Technicians', 'Pathology', 'Pune', 2.5, 3.6, 'Day', 9],
  ['Physiotherapist', 'Allied Health', 'Physiotherapy', 'Chennai', 3, 4.8, null, 1],
  ['Resident Doctor', 'Doctors', 'General Medicine', 'Kolkata', 9, 12, 'Night', 31],
  ['OT Nurse', 'Nurses', 'Operation Theatre', 'Hyderabad', 3.6, 5.2, 'Rotational', 6],
  ['Radiology Technician', 'Technicians', 'Radiology', 'Mumbai', 3, 4.2, 'Day', 12],
  ['Anaesthesiologist', 'Doctors', 'Anaesthesia', 'Bengaluru', 30, 45, 'Rotational', 2],
  ['Dietitian', 'Allied Health', 'Nutrition', 'Delhi', 3, 4, 'Day', 0],
];
const HOSPITALS = ['Seed City Multispeciality Hospital', 'Valley Care Hospital', 'Lakeside Heart Institute'];

const jobs = ROLES.map(([role, category, specialty, city, min, max, shift, applicants], i) => ({
  ...publicJob,
  id: `5eed0000-0000-4000-8000-0000000b${String(100 + i)}`,
  role,
  category,
  specialty,
  subSpecialty: i % 3 === 1 ? 'Paediatric' : null,
  city,
  location: `${city}, India`,
  salaryMin: min,
  salaryMax: max,
  shift,
  applicants,
  hospital: HOSPITALS[i % HOSPITALS.length],
  postedOn: ago(i * 2),
  createdAt: ago(i * 2),
  description: `${role} for our ${specialty.toLowerCase()} team in ${city}.`,
  requirements: ['Registered with the state council', `${1 + (i % 4)}+ years of experience`],
  perks: ['Accommodation', 'Health insurance'],
}));

// The seeded applications point at jobs of their own: list them too, so "Applied" shows on their cards.
const appJobs = seededApplications.map((a) => ({
  ...publicJob,
  ...(a.job as Record<string, unknown>),
  postedOn: ago(10),
}));

// One interview tomorrow at 11:00, so Home shows its interview card.
const tomorrow11 = new Date(Date.now() + DAY);
tomorrow11.setHours(11, 0, 0, 0);
const apps = seededApplications.map((a) =>
  a.status === 'InterviewScheduled' && a.interviewType === 'Virtual'
    ? { ...a, interviewDate: tomorrow11.toISOString() }
    : a,
);

installJobsBackend({ jobs: [...jobs, ...appJobs] as never, me: applicantMe as never });
installApplicationsBackend({ apps: apps as never });

const notifications = [
  { id: 'n1', title: 'Interview Scheduled', message: 'Your interview for Emergency Physician has been scheduled.', link: '/applications', read: false, createdAt: ago(0.05) },
  { id: 'n2', title: 'Offer Letter Received', message: 'You have received an offer letter from Seed City Multispeciality Hospital for Staff Nurse. Please review and respond.', link: '/applications', read: false, createdAt: ago(0.2) },
  { id: 'n3', title: 'Application Closed', message: 'Seed City Multispeciality Hospital has closed your application for Radiographer.', link: '/applications', read: true, createdAt: ago(3) },
];

server.use(
  http.post(`${API}/api/auth/login`, () => HttpResponse.json(loginResponse)),
  http.get(`${API}/api/auth/me`, () => HttpResponse.json(meResponse)),
  http.post(`${API}/api/auth/refresh`, () => HttpResponse.json({ token: loginResponse.token })),
  http.post(`${API}/api/auth/logout`, () => HttpResponse.json({ success: true })),
  http.get(`${API}/api/notifications`, () =>
    HttpResponse.json({ data: notifications, unreadCount: notifications.filter((n) => !n.read).length }),
  ),
  http.patch(`${API}/api/notifications/:id/read`, ({ params }) => {
    const n = notifications.find((x) => x.id === params.id);
    if (n) n.read = true;
    return HttpResponse.json({ success: true });
  }),
  http.patch(`${API}/api/notifications/read-all`, () => {
    for (const n of notifications) n.read = true;
    return HttpResponse.json({ ok: true });
  }),
  http.post(`${API}/api/push-tokens`, () => HttpResponse.json({ success: true })),
  http.delete(`${API}/api/push-tokens`, () => HttpResponse.json({ success: true })),
);

async function toRequest(req: IncomingMessage): Promise<Request> {
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  const body = chunks.length ? Buffer.concat(chunks) : undefined;
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v);
  return new Request(`${API}${req.url ?? '/'}`, {
    method: req.method,
    headers,
    body: body && req.method !== 'GET' && req.method !== 'HEAD' ? body : undefined,
  });
}

it('serves the phone until stopped', async () => {
  const httpServer = createServer(async (req, res) => {
    try {
      const request = await toRequest(req);
      const response = await getResponse(server.listHandlers() as never, request);
      if (!response) {
        process.stdout.write(`UNHANDLED ${req.method} ${req.url}\n`);
        res.writeHead(404, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ error: 'Not found (phone mock)' }));
        return;
      }
      process.stdout.write(`${req.method} ${req.url} ${response.status}\n`);
      res.writeHead(response.status, Object.fromEntries(response.headers.entries()));
      res.end(Buffer.from(await response.arrayBuffer()));
    } catch (e) {
      process.stdout.write(`ERROR ${req.method} ${req.url} ${String(e)}\n`);
      res.writeHead(500);
      res.end();
    }
  });
  await new Promise<void>((resolve) => httpServer.listen(PORT, resolve));
  process.stdout.write(`phone mock API on ${PORT}\n`);
  await new Promise(() => undefined);
});
