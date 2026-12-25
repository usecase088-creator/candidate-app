/**
 * D32: every screen pushed over the tabs has a stack header (back chevron + this title), drawn by StackHeader.
 * The job screen's title is short: the role is already in its header card (client review 2026-12-12).
 * Kept in one place so the root layout and the tests agree.
 */
export const PUSHED_SCREEN_TITLES = {
  'job/[id]': 'Job details',
  'saved-jobs': 'Saved jobs',
  // Website h1s, shortened (review 2026-12-19: the full h1s were cut off in the bar at 360 dp).
  'gov-jobs': 'Government jobs',
  'intl-jobs': 'International jobs',
  notifications: 'Notifications',
  settings: 'Settings',
  'delete-account': 'Delete account',
  // D36 item 3: the full profile, pushed from the Profile hub.
  'my-profile': 'My profile',
  'profile-builder': 'Build your profile',
  'cv-preview': 'My CV',
  // The in-app PDF viewer; the screen sets the real title from its `title` param.
  'pdf-viewer': 'Document',
  'application/[id]': 'Application',
  'apply/[jobId]/index': 'Apply',
  'apply/[jobId]/form': 'Application form',
  'apply/[jobId]/upload': 'Upload your CV',
  'dev-ui': 'Dev UI',
  '+not-found': 'Page not found',
} as const;

export type PushedScreen = keyof typeof PUSHED_SCREEN_TITLES;
