# Decisions

Every big choice for the project, in plain words. Claude Code must not change these without Raj.

## D1 — Computer for building (decided)

Windows laptop, 8 GB RAM, no Mac.

- 8 GB is tight for an Android emulator + Docker + Claude Code + Chrome together. So:
  - **Main test device: a real Android phone over USB.** Uses almost no laptop RAM. Maestro works on it.
  - Android emulator only when needed, one at a time, with 2 GB RAM set in its settings.
  - **No Docker.** The local backend uses a free cloud dev database instead (D13).
- iOS can't be built or simulated on Windows. iOS checks run in Expo's cloud (EAS) and on a real iPhone
  once the client's Apple account is ready.

## D2 — Bundle ID / package name (decided 2026-10-24)

**`work.apronhanger.candidate`** for Android and iOS (Raj). Matches the live domain apronhanger.work (D5).
**LOCKED (Raj, 2026-10-30): confirmed as final for Google Play and the App Store. A test in `src/lib/__tests__/appConfig.test.ts` fails if it changes.**
Variants: `work.apronhanger.candidate.dev`, `work.apronhanger.candidate.preview`.

The app's permanent ID inside the stores, like a username. Users never see it. Google calls it
"package name", Apple calls it "bundle ID". **Once the app is published it can never be changed**;
a new ID means a brand new app with zero users.

It is written as the company domain backwards plus the app name.

- (Earlier proposal `in.apronhanger.candidate` dropped: the live domain is .work.)
- Dev and test builds get `.dev` and `.preview` at the end, so they can sit on the same phone as the real app.

## D3 — OTP during testing (decided)

The backend sends real SMS through Fast2SMS and has no test mode.

- **Automated tests (Jest, Maestro, Playwright):** the local backend copy gets a local-only patch: OTP
  `123456` works for fake test numbers. No SMS is sent. Nothing changes in the job repo.
- **Manual checks of the real SMS flow:** Raj's own number. Stored only in `.env.local` as
  `TEST_MOBILE` (gitignored). Never written in code, docs, tests or commits.
  Each OTP uses the client's Fast2SMS credit, so only for a few manual checks.
- **Staging (from week 4):** the same test mode added properly to the backend, only active when
  `NODE_ENV` is not production.

## D4 — Staging backend (proposed, needed by week 4)

A copy of the backend for testing backend changes before they go live. Render free web service +
Neon free database with empty tables and test data only (no real users). Made with the project Gmail.

**Update 2026-10-26 (Raj):** staging is **never** created in the client's Render workspace. Free services share
750 instance hours per workspace, so a second free service could get the live backend suspended. Staging goes in
Raj's own Render account, later. Until then no staging service exists and `npm run staging:deploy` stays unused.

## D5 — Candidate domain for app links (decided 2026-10-24)

Live candidate website: **apronhanger.work** (Raj). Email links on this domain can open the app (Phase 4).

## D6 — Which backend commit is live (checked 2026-10-24, re-check before Phase 4)

- Render service `job` (`srv-d91b9pjsq97s73a3frsg`, **free plan**, https://job-ojsr.onrender.com), auto-deploys
  branch `conflict-resolution1`. Live deploy: commit **`35406b4`** (2026-10-04).
- Our reference clone is `3fa6885` (2026-10-08), 2 commits ahead. Those 2 commits change **website files only**;
  `backend/` is identical, so `docs/reference/API.md` matches the live backend.
- Backend work in Phase 4 branches from the live commit at that time (check again via the Render API, read-only).
- **Reference synced 2026-10-26 (start of Phase 2, Raj):** `../job` was brought from `3fa6885` to **`f185fe0`** (the live commit,
  = head of `origin/conflict-resolution1`) with `git fetch` + `git merge --ff-only` and nothing else. The only backend changes are the
  hotfix PR 1 and PR 2 (saved-jobs `applicants` instead of `applications`, no `postedBy.email` in the public job list, allow-listed
  `PUT /api/candidates/me`). Contract tests re-run against `f185fe0`.

## D7 — Account for app services (decided)

Expo is the service that builds the app files for the stores. It needs an account, and so do
Sentry (crash reports) and Firebase (Android push, Phase 4).

- **Changed 2026-10-24:** all made with the **email the client provided for this project** (not a Gmail of Raj's),
  on free tiers. Expo, Sentry, Neon (dev), Cloudinary (dev). So they already belong to the client; nothing to hand over.
- Google Play and Apple accounts stay with the client; Raj is added as a team member.
  Apple/Google organisation accounts wait for the D-U-N-S number (not done yet, 2026-10-24).
- **Store fees (agreed by phone 2026-10-24):** Google Play and Apple Developer fees are billed to and paid by
  the client.

## D8 — Expo plan (decided)

- Start on the **Free plan**. Running the app on the phone/emulator from the laptop (`npx expo run:android`)
  is free and doesn't use Expo builds at all.
- Free plan has a limited number of low-priority cloud builds per month and only a small number of
  free CI minutes for cloud test runs. It stops when used up (no surprise bill) and resets on the 1st.
- If it runs out in weeks 3–8, take **Starter ($19/month, includes $45 build credit)** for those months and cancel after.

## D9 — Expo SDK version (decided 2026-10-24)

**SDK 58** (`expo@~58.0.19`, React Native 0.88, React 19.3, TypeScript 6.0, Expo Router 58). Latest stable
at project start (SDK 58.0.0 released 2026-09-29). Node 22.13+ or 24.3+ required. Stay on it unless a store rule forces an upgrade.

## D10 — URL scheme (decided 2026-10-24)

`apronhanger://` for production — lets links open screens inside the app.
Dev and preview builds use `apronhanger-dev://` and `apronhanger-preview://`, so links open the right copy
when several are installed on one phone (same idea as the bundle ID suffixes in D2).

## D11 — Theme (decided)

Website light theme only. The app stays readable when the phone is in dark mode.

## D12 — Not in the app (decided)

Messages screen ("coming soon" on website) and admin "view as candidate".

## D13 — Local development database (decided)

A free Neon project made with the project Gmail, used only for local development and tests.
Never the production database.

## D14 — Files and emails in development (decided)

A separate free Cloudinary account (project Gmail) for dev uploads, so test files never land in the
client's real storage. Emails in dev: no real sending; Claude Code makes sure the local backend copy
doesn't crash when the email key is a dummy.

## D15 — Error text colour (decided 2026-10-25)

Small error text uses **`#D4212D`** (`oklch(0.56 0.21 25)`), slightly darker than the website's `--destructive`
`#E23439`, which is 4.4:1 on white and fails WCAG AA for small text. `#D4212D` is 5.2:1 on white and 5.0:1 on
`--background`. Same hue. Buttons, icons and borders keep `#E23439`. (Raj, THEME.md note 2.)

## D16 — Gradients (decided 2026-10-25)

`expo-linear-gradient` (Expo SDK) for the website's gradients: the signup button (`.btn-shiny-premium`) and later
the gov jobs hero. (Raj, THEME.md note 3.)

## D17 — "Edit signup details" keeps the typed values (decided 2026-10-25)

On the website, going back from the signup OTP step empties every field (uncontrolled inputs remount). The app keeps
name, mobile, email and password filled, so the user only fixes what was wrong. Everything else follows the website. (Raj)

## D18 — Say why the user was signed out (decided 2026-10-25)

The website silently sends the user to sign-in. The app's login screen says
"Your session has expired. Please sign in again." for an expired or rejected token, and shows the backend's
message for a suspended or deleted account (403). App wording. (Raj)

## D19 — Lottie animations like the website (decided 2026-10-25)

`lottie-react-native` (version picked by `npx expo install` for the SDK; native, needs a rebuild) plays the website's
own animation files from `../job/candidates/public/`, copied into `assets/lottie/`: sign-in/sign-up success,
OTP sent, password reset success. Reduce Motion: shown without playing, as the website does. (Raj)

## D20 — Only the store build talks to the live server (decided 2026-10-25)

The live Render backend is production. **Only the production (store) build uses it.** Development and preview builds
talk to the test backend (dev Neon database, OTP test mode): the local copy now, and a staging server on a separate
Render workspace (D4, `RENDER_STAGING_API`) once deployed, via `PREVIEW_API_URL`. `app.config.ts` refuses to build any
non-production variant pointed at the live server; preview/development allow plain http to the test backend on
Android, production stays https-only. The first preview APK (EAS build 7a176915, 2026-10-25) pointed at the live
server: do not install or share it. (Raj)

## D21 — Security hotfix on the live website backend (decided 2026-10-25; status 2026-10-26: PR 1 and PR 2 live, A5 parked)

Raj built the website, so security and privacy bugs in it (someone can see or change data they shouldn't) are fixed
**for free**, with his approval, before Phase 2. Bugs that expose nothing and improvements are not free: bugs are listed
for Raj to decide, improvements become paid change requests (`docs/CHANGE-REQUESTS.md`).

Rule change, only for this hotfix (see CLAUDE.md): `../job` stays read-only; the fix is made in a separate clone
`../job-hotfix`, on branch `hotfix/saved-jobs-privacy`, branched from the commit that is actually deployed on Render
(Raj gives it; if it is not the head of `conflict-resolution1`, stop and tell him). No push to the deployed branch, no
merge, no deploy, no production data, no Render API writes. Raj reviews, merges and deploys. The exception ends when Raj
confirms the hotfix is live. Which issues are fixed: those he approves from `docs/client/ISSUES-TRIAGE.md` group A. (Raj)

**Status (2026-10-26):** PR 1 (A1 saved-jobs leak, A4 recruiter email; fix `08cd1ea`, merged `5b569f1`) and PR 2 (A3 unfiltered
profile save; fix `1373342`, merged `f185fe0`) are live on Render. A5 is PARKED
until the client answers; A2 and B8 are untouched (details: local `docs/client/`). The working method (separate clone `../job-hotfix`, branch, Raj merges and
deploys) stays in force for any backend change; see CLAUDE.md and `docs/HANDOFF.md`.

## D22 — One-off read-only production DB check for the A3 abuse check (2026-10-26, Raj) — CLOSED

Exception to D13. Raj explicitly allowed using the production database URL from `../job/backend/.env.txt`
(file is git-ignored in the job repo, never copied, never printed) **read-only**, once, for the SELECT statements in
`docs/client/A3-production-checks.sql`. How: every connection runs inside `SET TRANSACTION READ ONLY`, only statements that
start with SELECT are sent, output is counts and IDs only (no names, emails, phones), the URL and credentials are never
printed or logged. Nothing else may use that URL. The exception ends when the A3 results are delivered; D13 applies again.

**Final status: CLOSED (2026-10-26).** Used twice, both times on Raj's explicit request the same day, same SELECT file, read-only
transactions, counts and IDs only (result: clean, see `docs/client/ISSUES-TRIAGE.md` status table). The production URL is never used
again, not even read-only, unless Raj says so. If a production check is ever needed again: a read-only Neon role, created by Raj.

## D23 — Phase 2 follows the website, with five deliberate differences (2026-10-26)

1. **Categories rail from real data.** The website never renders its category rail and its ids could not match real jobs (`Job.category` holds the recruiter's role type). The app builds the rail from the distinct `category` values of the loaded jobs, with "All Roles" first.
2. **Save is optimistic** (PLAN.md): the bookmark changes at once and goes back with the website's error text if the server refuses. `409 Job already saved` and `404 Saved job not found` mean the wanted state is already true, so they are not rolled back.
3. **Steppers instead of sliders** for experience (0-15) and salary (0-50, step 2): same ranges, no new native library, easier to hit on small phones.
4. **Match score on job details**: the app sends the token, so "Your profile matches {n}% ..." shows when the server has a score (the website's job page never sends the token).
5. **Failed lists show "Something went wrong" + Try Again**; the website shows an empty list. The "Build my CV" buttons wait for Phase 4; "Apply Now" says it arrives in the next update until Phase 3.

## D24 — Staging server exists (2026-10-27, Raj)

`apronhanger-staging-api` on **Raj's own Render workspace** (free plan, Singapore, `https://apronhanger-staging-api.onrender.com`), created with `npm run staging:deploy` and the staging key. Deploys `staging-backend/` from `main` of the app repo (synced to reference `f185fe0`), NODE_ENV=staging, own JWT secret, OTP test mode on, **the dev Neon database** (shared with `backend:local`; a separate Neon branch is still open). Raj paused his other free service on that workspace first (free instance hours are per workspace). `app.config.ts` now blocks only the live host (`job-ojsr.onrender.com`, apronhanger.work), so test builds may use staging. The `e2e-test` EAS profile points at staging, so the iPhone simulator run can reach a backend. The free plan sleeps (~50 s): the workflow wakes it first.

## D25 — Phase 2 accepted; repo stays public (2026-10-27, Raj)

Raj accepted Phase 2 (Android phone 9/9, iPhone simulator 9/9). `usecase088-creator/candidate-app` **stays public** (free GitHub macOS minutes) and Claude may push to `main` of this repo without asking each time.
This does not change the rules for `../job`, `../job-hotfix`, the deployed branch or Render. Because the repo is public: never commit secrets, `.env*`, `docs/client/`, personal data or client-only material.
Known exposure, accepted by Raj: `staging-backend/` (a copy of the client's backend at `f185fe0`, including the open items kept in local `docs/client/`) is public. Revisit before the store submission.

## D26 — Phase 3: permissions, confirm steps, uploads (2026-10-27, Raj)

1. **Permissions (checked on the merged files, 2026-10-27).** Only camera and photo access, with reason texts.
   - **Android release manifest** (preview variant, `processReleaseMainManifest`): `INTERNET`, `ACCESS_NETWORK_STATE`, `ACCESS_WIFI_STATE` (offline detection), `VIBRATE` (React Native default, no prompt), `CAMERA`.
     No microphone, no storage or media read/write, no biometrics, no screen overlay. Blocked in `app.config.ts`: `RECORD_AUDIO`, `READ/WRITE_EXTERNAL_STORAGE`, `READ_MEDIA_IMAGES/VIDEO/AUDIO`, `USE_BIOMETRIC`, `USE_FINGERPRINT`, and `SYSTEM_ALERT_WINDOW` (preview and production).
     Files and gallery pictures come from the system document picker and photo picker, which need no permission. The debug build adds `SYSTEM_ALERT_WINDOW` and `ACCESS_LOCAL_NETWORK` itself (developer menu, Metro); they are not in release builds.
   - **iOS Info.plist:** `NSCameraUsageDescription`, `NSPhotoLibraryUsageDescription` (wording in `app.config.ts`). No microphone text, no Face ID text (`expo-secure-store` `faceIDPermission: false`; the app uses no biometrics).
     `NSAppTransportSecurity` allows plain http only in development and preview (D20).
   - Tests in `src/lib/__tests__/appConfig.test.ts` fail if any of this changes.
2. **Confirm step** before **Decline** (interview) and **Reject Offer**: a short dialog, one tap more. The website has none; both actions are final. Deviation from the website, deliberate.
3. **Uploads with progress run through `XMLHttpRequest` inside `src/api/createApiClient.ts`** (same token, base URL, timeout and error mapping as `fetch`), so "no network calls outside the client" still holds. If MSW cannot intercept React Native's XHR under jest-expo, the transport sits behind a small interface and is faked in tests.
4. **Photo quality:** camera and gallery pictures use the picker's quality setting (about 0.7) before the 5 MB check.
5. **Part 1 demo account:** a demo candidate with a filled profile (completeness ≥ 30), seeded on the local backend and on staging. No "complete my profile" screen in Phase 3; the structured-form review step comes with the Phase 4 profile builder.
6. **iPhone:** assume the client's Apple account is not active: simulator build plus screen recording (Raj tells if that changes). Every EAS build is asked first.

## D27 — Phase 3: where the app differs from the website on applications (2026-10-27)

Raj approved the Phase 3 plan on 2026-10-27; these are the deliberate differences found while building it.

1. **Answers live on an application screen, not inside the list.** The website puts the answer card (interview, documents, offer) inside each
   row. A phone list recycles its rows, so text typed into a reschedule box or files chosen for a document request would be lost on scroll. The list
   row opens `application/[id]`, which holds the full card. Everything else on the row is the website's.
2. **"View Offer Letter" opens the letter.** The website's button links to its home page. The app opens the letter in the in-app browser (http(s) only)
   and adds "Download or share" (download to the cache, share sheet, copy deleted afterwards).
3. **Confirm before Decline and Reject Offer** (D26). The website has none. Native: the phone's alert; web build: the browser's confirm box
   (`src/lib/confirm.ts`, `confirm.web.ts`, because `Alert.alert` does nothing on react-native-web).
4. **Pill colours follow the status, not its label.** The website colours a pill by words in the label, so "Offer Rejected" and "Job Closed" came
   out green or grey and "Additional Docs Required" lost its amber. Closed states are red; documents are amber.
5. **A closed job shows its closed message** in the timeline (the website compares against the wrong label and never shows it).
6. **Job questions use buttons, not a drop-down.** A select shows all its options as buttons and a yes/no question shows Yes and No.
7. **Requested documents accept PDF, JPG, PNG and WebP only.** The website's picker also offers Word files, which the server then rejects. Size is
   checked on the phone (5 MB), because the server answers 500 for a file that is too big.
8. **Errors keep the website sentence as the headline and add the server's reason** when it is a refusal a person can act on ("Failed to update
   status: Cannot move from ..."). Server errors never show raw server text.
9. **"Start form" and "Edit & apply" open a page that says the 15-step form arrives with the profile builder (Phase 4).** CV upload and Quick Apply
   work for candidates whose form profile exists (Raj's answer 1: PLAN.md order).
   **Superseded 2026-11-23** (Raj: "make the necessary things as website"): "Start form" / "Edit & apply" now open the 15-step form in apply mode, like the website wizard: the job questions on Review, "Submit application" sends the application with the form profile and the first attached file as this job's CV, without saving the profile.
10. **The apply chooser waits for the candidate row.** If it cannot be loaded the screen shows Try Again instead of locking Quick Apply by mistake.

## D28 — Phase 4: profile builder and settings (2026-10-28, decided by Claude overnight, Raj to confirm)

Raj was asleep and asked for decisions to be taken and listed. Each can be reverted.

1. **A5 unchanged (Raj).** The app and the document vault follow the website's current behaviour. The question for the client is in local `docs/client/CLIENT-QUESTIONS.md`.
2. **B8: the builder never changes the sign-in phone or email.** Step 1 shows them read-only, filled from the account (`/api/candidates/me` top-level `phone` and `email`), and the saved profile always carries those two values. Everything else in the profile JSON that the form does not edit is sent back unchanged.
3. **Dates are typed as YYYY-MM-DD** (the website's date-picker format). No date-picker library (CR-006 would add one).
4. **Salary ranges are two number boxes each** (0-120 LPA like the website's sliders), not sliders.
5. **Each step is saved when Next is pressed** (PLAN: save per step), with the whole profile in `PUT /api/candidates/me`. The step reached is kept in SecureStore (`profile.builder.step`, a number). Side effect to know: a half-filled profile can already be saved on the server (the server decides what a profile with low completeness may do).
6. **Selections are buttons** (single choice and multi choice), as in D27 item 6. Lists (qualifications, experience, ...) have Add and Remove.
7. **Settings** (Profile tab) holds Privacy Policy, Terms, version and Sign out. Links are `https://apronhanger.work/privacy-policy.html` and the terms PDF (same as the sign-up screen); the privacy URL is assumed to exist on the candidate site.


## D29 — Phase 4 changes asked by Raj (2026-10-30)

1. **Notifications: a bell in a top bar** over the four tabs (brand on the left, bell with the unread count on the
   right, "99+" above 99), opening the notifications list. No new tab. The Profile-tab "Notifications" button is gone
   (replaces D28 summary item 8). The tab screens no longer take the top safe area themselves; the top bar does.
2. **Account deletion data list** for the privacy policy and the Play data-safety form: `docs/store/ACCOUNT-DELETION-DATA.md`.
3. **Profile drafts stay on the phone until the last step** (Raj approved): Next sends nothing; the profile is saved only by
   "Save profile" on the Review step, as on the website ("Save & generate CV"), so Quick Apply eligibility starts at the same
   point. Draft, step and picked vault files live in one app-private folder per user id (`profile-drafts/<userId>/`), are
   checked against the user id when read, and are removed at every sign-out and after a successful save. The final save is
   safe to retry: waiting files are uploaded in groups of 10 and each uploaded group is written to the draft at once, so a
   failed profile save (or an app restart) never uploads them again. Replaces D28 item 5.
4. **Dates use the phone's date picker** (Raj approved `@react-native-community/datetimepicker` 9.2.1, not `@expo/ui`): Android
   system dialog, iOS calendar sheet with Done/Cancel; stored as YYYY-MM-DD like the website; work dates cannot be in the
   future; optional dates can be cleared. Expo web (Playwright only) has no date picker. Replaces D28 item 3; CR-006 date part.
5. **Store ID `work.apronhanger.candidate` is locked** (D2).

## D30 — Guest browsing and store-launch permissions (2026-11-01, Raj approved)

1. **A signed-out visitor sees the app, like the website.** The app opens on Home with the job feed; Search by role and city
   works; a job opens with its details (the website's `/jobs/:id` has no sign-in guard). Everything that needs an account asks to
   sign in and brings the visitor back afterwards (website `useAuthGate`): saving a job, applying, the filter sheet, picking a
   category, Saved jobs, Govt Jobs, International Jobs, and the Applications and Profile tabs (a "Sign in" prompt in the tab).
   The top bar shows "Sign in" instead of the bell. The recommended rail is hidden. A guest never asks the server for anything
   that needs an account. Reason: Apple 5.1.1 (v) "if your app doesn't include significant account-based features, let people
   use it without a login" (B7).
2. **One deliberate difference from the website:** the website's job *card* sends a guest to sign-in when tapped (only a direct
   link to a job works). The app opens the job for a guest, because the page is public on the website and a store reviewer who
   cannot open a job would raise 5.1.1 (v). Save and Apply are still gated. Raj can revert this to "card tap asks to sign in".
3. **Where to go after signing in** is kept in memory only (never in storage or a link), is one of our own guest-reachable
   screens or nothing (Home), and is used once (`src/features/auth/signInGate.ts`).
4. **Sign-out behaviour is unchanged:** Settings and the other account screens still go to the login screen (with the
   reason notice). Tabs no longer redirect; a session that ends while a tab is open leaves the visitor as a guest, and the
   Applications and Profile prompts show the "session expired" notice.
5. **Blocked Android permissions (B18, closed 2026-11-01):** `RECEIVE_BOOT_COMPLETED`, `READ_APP_BADGE` and the 19 launcher badge / shortcut
   permissions expo-notifications adds. The app sets no icon badge and schedules no local notification (every notification is a
   remote push), so none of them is needed, and the Play listing would show "run at startup" to users. Kept on purpose:
   `INTERNET`, `WAKE_LOCK`, `VIBRATE`, `POST_NOTIFICATIONS` and the Firebase receive permission (push delivery). Checked on the
   phone with EAS build 1c1ad1f7: the APK declares 10 permissions (was 31) and a recruiter action on staging still delivers a push.
6. **Notification permission on Android 13+:** the system reports "denied" before the app has ever asked. "Denied but can be
   asked again" now counts as "not asked yet", so the permission question and Settings' "Turn on notifications" button show.
   When notifications are already allowed at sign-in, the phone is registered silently (Android 12 and older, or a second
   account on the same phone). Found on the phone on 2026-11-01.
7. **Large text (font scale 2, 320 pt), found on the phone 2026-11-01:** Android draws expo-symbols icons as text, which
   grew with the font size and clipped the bell and tab icons (new `Icon` component divides the glyph by the font scale);
   and the tab bar was too short for its labels (`src/theme/tabBar.ts` adds the room, up to the 1.3x label cap).

## D31 — Request timeout 60 s (2026-11-17)

The default request timeout went from 20 s to 60 s. The free-plan staging server sleeps and takes about 55 s to wake; the client's first open and first sign-in on the preview build ended in a timeout error. Uploads keep their own 60 s. The rule for a retry (network, timeout, 5xx on queries only) is unchanged. A production server that is always on answers in well under a second, so users there are not affected.

## D32 — Premium UI redesign (decided 2026-11-21; see docs/design/UI-REDESIGN.md)

The client found the preview build working but not premium (spacing, oversized text). Raj: the app may look better than the website; colours and theme stay close to the website (navy + brand blue, Inter); layout, type ramp, spacing, chrome, feedback and motion are the app's own. Website wording stays. Treated as included in launch prep (no change request). The system, the screen plan and the five open decisions (native headers, expo-haptics, react-native-svg, sentence case, status colour by need) are in `docs/design/UI-REDESIGN.md`; the audits and research live locally (scratchpad) and the installed design skills in `.claude/skills/`.

Raj approved on 2026-11-21: native stack headers on pushed screens; `expo-haptics`; `react-native-svg`; sentence case for all app labels (headings and messages keep the website wording); application status colour by need (amber = needs you, blue = waiting, green = done, red = closed; amends D27 item 4).

Raj approved on 2026-11-22: (1) on iPhone the filters open as the system page sheet (`presentation: 'modal'`); the react-native-screens form sheet broke the header + scroll + footer layout there. Android and web keep the full-height bottom sheet. (2) The destructive red is `#C81E2A` instead of the website's `#E23439`: an accessibility exception, so red text and white-on-red buttons reach WCAG AA contrast. (3) A new preview build for the client.

## D33 — Website-parity UI (decided 2026-12-09; see docs/design/UI-ROUND3.md)

The client tested preview `e310adf9` and listed 12 UI issues: no picture slider, text too large ("minimal like the website"), no depth on cards and buttons, no gap between job openings, no footer, crowded job page, a CV that does not look like a CV, no notification sound, no notification permission prompt, the ApronHanger logo missing, fonts different and big, no glass effect. The cause: D32 aimed at platform-guide conventions; the client's reference is the website. Raj (2026-12-09): fix all of it, "picture perfect, as the client wants"; any package allowed; reversing D32 and D29 parts is approved.

Decided: (1) type ramp = the website's measured phone sizes (body 14, meta 12, pills 11, row title 14/600, title 20, hero 26). (2) Lists are separate white cards with a 12-pt gap and the website's soft shadow (replaces D32's single sheet with hairlines). (3) Glass: `expo-blur` on iOS, see-through white without live blur on Android and web. (4) Home hero = the website's three-photo cross-fading slider with its white overlay. (5) A footer (logo, disclaimer, legal links, support e-mail) at the end of Home and Profile. (6) The CV screen looks like a CV document (sheet with the website's navy header). (7) Notifications: sound while the app is open, a high-importance Android channel, and a one-time "turn on notifications" prompt after sign-in (amends the Phase 4 rule "ask only after the first application"). (8) The ApronHanger logo for the app icon, splash and header (replaces the Expo template icon); the only logo file today is the website's 96x130 webp: a high-resolution original is needed from the client.

## D34 — Client-review round: hospital logo tile and status colours like the website (2026-12-12, Raj approved)

A client-style review of the real app on the phone listed the remaining differences from the website. Raj (2026-12-12): "match the website, building icon and purple/green". (1) A hospital without a logo shows the website's building icon on brand-soft, replacing D32's coloured initials tiles. (2) Application status colours follow the website (`candidates/src/lib/applicationStatus.ts`): interview purple (indigo), offer green (emerald), applied muted. This replaces D32's "colour by need" (amber/blue/green/red).

## D35 — Client round: in-app PDF, calendar, CV, hero, profile, 10 interactions, own notification tone (2026-12-19/20)

The client asked for 7 changes and 10 interactions after preview `e7bfb610`: notification sound, offer letters inside the app, a
smaller footer, header typography, a recruiter-ready CV, a premium loader instead of the reload button, and toggle squash, hold to
confirm, magnetic button, tab pill glide, skeleton handoff, button to progress, origin-aware menu, search expand, velocity tilt and a
liquid heart. From his call: the calendar overflowed, a new Home hero, a new Profile, and the app name "ApronHanger". Raj
(2026-12-19): build all of it in the app, any library allowed, keep the radiant theme, not a paid change request; test on the phone
first. Three client-style review rounds on the phone followed; fixes are in the same round.

Decided:
1. **PDFs open in the app** (`react-native-pdf` + `react-native-blob-util`, new `pdf-viewer` route with share). Offer letters and
   the CV's attached document use it.
2. **Calendar:** own bottom-sheet calendar (`CalendarSheet`), replacing `@react-native-community/datetimepicker`.
3. **Home hero:** animated aurora with a live job ticker and tilt parallax (`expo-sensors`); replaces the D33 three-photo slider.
4. **Liquid heart replaces the website's bookmark** for saving jobs (client's request). On the job page: a square heart next to a
   wide "Apply Now".
5. **One header on pushed screens:** our `StackHeader` (same 52-pt row as the tab `TopBar`, title about 14 dp after the back arrow)
   replaces the native stack header of D32. Reason: the native header was taller than the tab bar header and its title sat 37 dp
   from the arrow; the client's review asked for consistent headers. Checked on the phone 2026-12-19.
6. **Profile strength:** one number for Profile and the profile builder (`profileStrength()`, the website's completeness checks),
   so a complete profile shows 100%. The builder no longer shows the website's separate "Application readiness" %; this
   difference is in the client doc for his confirmation.
7. **Own notification tone:** the client chose "Pluck" (2026-12-19), an original tone made for the app
   (`assets/sounds/notification.wav`, bundled by the expo-notifications plugin). Android cannot change the sound of an existing
   channel, so the tone has a new channel `alerts`; `default` stays for pushes that still name it. The backend change (sound
   `notification.wav`, channelId `alerts`) is on `feat/push-sound` in `../job-hotfix`. **Order:** merge it into staging only after
   the client has installed a build with the `alerts` channel; older builds lack it and would show pushes without the banner.
   To change the tone later, replace the file under the same name: no backend change. The fingerprint runtime policy keeps
   over-the-air updates off older builds.
8. **"Posted" age comes from `postedOn`:** the backend saves `postedDays: 0` and never updates it, so every job read "Posted
   today" and "Latest" did not sort. The website has the same bug (listed in `docs/client/website-issues.md`).
9. Smaller items: footer about 190 pt (was about 430); Material-style switch, hold button, origin menu, search expand,
   swipe-to-read with tilt on notifications; loader and skeleton handoff on lists; step names under the application progress
   dots; "Join Meeting" as a button; plain consent checkboxes and live password rules on sign-up.

Pending with the client (doc `ApronHanger-app-ideas`, sent 2026-12-20): 28 app-only changes that differ from the website, including
moving the footer into Profile (reverses D33 item 5, which the client asked for), a "My jobs" tab, Profile as a hub, and a single
Apply panel. Nothing from that list is built until he answers.

## D36 — Client answered the app-ideas doc (2026-12-20)

The client approved all 28 ideas in `ApronHanger-app-ideas` and the five "already changed" items (A–E), with two changes:

- **Item 7 (after applying):** not "stay on the job". After a successful apply the app opens **Search with the search fields
  the user had chosen** (like Naukri), so he can keep applying from there. The search store already keeps those fields.
  A short "Application submitted!" message stays, with a link to the application.
- **Item 23 (notifications):** besides the clean list, a notification must **open the place it is about**. Today every
  candidate notification from the backend links to the general `/applications` list (`applicationRoutes.ts`), not to the
  application. App-only fix: match the notification to the user's application by job title and hospital in its message
  and open that application; fall back to the list. A backend change (send `/applications/<id>`) would be cleaner and
  needs Raj's OK.

Item 1 (footer into Profile → More) reverses D33 item 5 with the client's approval.

## D37 — Client round 3 on preview `bbbebf6a` (2026-12-21/22)

The client's reply to the D35/D36 build (WhatsApp, 2026-12-21, 02:00–04:00): the hero animation "looks very bad" (his
reference: a calm, bold gradient banner with one big headline and a prompt box), the fonts "mismatch", the CV is "hazy
and incomplete", the tab-bar press circle is cut off, tab switches feel slow with no swipe, the notification permission
was never asked, "Bangalore" must find "Bengaluru", there is no reload animation, the tone is too loud, plus new asks:
profile views, applies-match in 7 days, top companies, no header on Home (hero from the top, bell on it), a sidebar on
every page (Naukri), rotating search hints (Naukri), an incomplete-profile card on Home, livelier buttons.
Raj (2026-12-22): build all of it, including the parts that need backend and database work; the extra features are
noted as out of scope but done for the relationship. Decided:

1. **Home hero is calm and starts at the top.** `HeroBanner` replaces the D35 aurora (Skia canvas, ticker, tilt, tap
   ripple: all removed with their files). A still navy-to-brand gradient with two slowly breathing glows, one 32-pt
   headline, the search pill and up to three popular searches from the loaded jobs. Home has **no tab header**: the hero
   carries the menu, the brand and the bell (or Sign in). This reverses D32's "one slim top bar" on Home only and D36
   item 10 (the compact signed-in greeting): signed in and guest get the same big hero, the greeting is the eyebrow.
   That also closes the "font mismatch": the only header set in a different size was Home's.
2. **CV:** city + state, LinkedIn, job-search status and preferred locations are printed (the form asked for them, the
   CV dropped them); no grey lighter than `#3B4558`, nothing under 9.5 pt (the A4 page shrunk to a phone looked hazy).
3. **Complete-your-profile card** under the hero while `profileStrength()` < 100 (own look, not the client's Indeed
   screenshot); it replaces the signed-in build strip. Guests keep the website strip, now under the hero.
4. **Insights row** (profile views and applies match, last 7 days) and **top hospitals** rail on Home. Profile views
   need a new backend table and recording in the recruiter endpoints (`feat/profile-views` in `../job-hotfix`, one
   endpoint `GET /api/candidates/me/insights?days=7`); the app hides the row on 404, so older servers are fine. Top
   hospitals are computed in the app from the loaded jobs.
5. **App drawer** on every screen (`AppDrawer`, root layout, zustand `drawerStore`), opened from the hero menu, the
   TopBar and StackHeader hamburgers, and an edge swipe. It does not replace the Profile hub (D36): same destinations.
6. **Swipe between segments** in My jobs (not between the bottom tabs: no platform does that). Tab-bar button with a
   contained press (the borderless ripple was clipped), all four tabs mounted after sign-in and their data prefetched.
   Side effect of `lazy: false` (found by Maestro `apply-form`, 2026-12-23): Search computed its "first open" keyboard focus
   at mount, which is now sign-in, so arriving after an apply (`applied=1`) opened the keyboard over the "Application
   submitted!" toast. The first open is now the first time the screen gains focus (`useFocusEffect`), never an arrival
   after an apply.
7. **Search:** Indian place-name aliases (Bangalore/Bengaluru …) and a typo fallback in the app (the backend search is a
   plain `contains`), with "Showing results for …" and a "Search for … instead" link. An alias hit shows no note (same
   place). Deviation from "website wins": when the website's whole-text match finds nothing and the query has two or more
   meaningful words ("Staff Nurse in Kolkata"), every word must appear somewhere instead; the website's result is kept
   whenever it finds anything. Rotating placeholder hints every 2 s in the Search field and the hero pill.
8. **Pull-to-refresh on every data screen** with a one-time "pull down to refresh" hint; the tone re-exported about
   10 dB quieter (same file name, same `alerts` channel); primary buttons get a sheen and a firmer press.
9. **Notification permission:** not a bug. The client installed over the previous build, so the granted permission and
   the "already asked" flag carried over; a fresh install shows the sheet after sign-in.

**Second pass, 2026-12-25** (client-eye and speed review of the build `70b365c0`; Raj: go ahead without approval):

10. **Signed in at once.** With a saved token and user the app opens signed in and checks `/api/auth/me` in the
    background (401/403 still signs out, no network keeps the session). An answer that belongs to a session that has
    ended is dropped. After sign-in, jobs, profile and applications load first; saved jobs, notifications and insights
    half a second later. Job details open from the list's data and refresh behind it; touching a job row starts the fetch.
11. **Card shadows are one layer** (`shadows.card`, `shadows.soft`), not the website's two: a deliberate deviation.
    Measured on Home on the Realme: two layers 15 ms GPU per frame, one layer 12, none 10; blur size made no difference.
    The closed drawer is not drawn (its shadow greyed the left edge of every screen).
12. **Home under the status bar:** light icons on the hero, dark after it; a strip in the page colour behind the clock
    once the hero is gone; the pinned search bar clears the clock. Popular searches are one line that scrolls sideways.
    Hints are only shown when they find a job and fit the pill.
13. **Top hospitals** shows with three or more hospitals, or two when one has at least two open roles.
14. **Drawer edge swipe** only on the four tab roots (pushed screens keep the system back gesture). The button sheen
    plays three times, only on the focused screen, never on small buttons.
15. **Start:** the splash hides 150 ms after the app's first commit, and the window behind the app is the page colour
    (`backgroundColor` in `app.config.ts`), so dark-mode phones no longer flash dark grey.
16. **2026-12-30, after Raj's header and speed check (replaces parts of 5, 12 and 15):** the strip behind the clock is there
    from the first points of scroll (navy over the hero, page colour after it). The hero and profile cover glows breathe
    once and rest (the endless loop drew ~59 frames a second on a still Home; now ~8, the rotating hint). The hidden tabs
    mount by themselves right after Home, one at a time (`useStagedTabs`), instead of all before the first frame. Unknown
    links open our own "Page not found" screen with the website's button, "Go to opportunities".
17. **2026-12-30, hero colours, dashes and edges (Raj; replaces the hero look of 5 and the strip colour of 16):** the hero is
    one still vertical fade, bright blue at the top to near-black (the client's own reference in blue), with open colour
    above the greeting, a 38-pt semibold headline and a dark search pill with a white arrow. The two round glows are
    gone. The strip behind the clock takes the hero's colour at that height (`logic/heroColor.ts`).
    **No long dash (U+2014) in any text the app shows**, although the website has them: a full stop, comma or colon
    instead, and "-" for an empty value (`src/test/__tests__/noLongDash.test.ts` guards it). Number ranges keep "–".
    The tab bar keeps at least 8 dp under its labels when the phone reports no bottom safe area.
