/**
 * D32: every screen pushed over the tabs uses the native stack header (system back chevron + this title).
 * The job screen's title is short: the role is already in its header card (client review 2026-12-12).
 * Kept in one place so the root layout and the tests agree.
 */
export const PUSHED_SCREEN_TITLES = {
  'job/[id]': 'Job details',
  'saved-jobs': 'Saved jobs',
  // Website h1s in sentence case, without the emoji.
  'gov-jobs': 'Government jobs & exams',
  'intl-jobs': 'International healthcare jobs',
  notifications: 'Notifications',
  settings: 'Settings',
  'delete-account': 'Delete account',
  'profile-builder': 'Build your profile',
  'cv-preview': 'My CV',
  // The in-app PDF viewer; the screen sets the real title from its `title` param.
  'pdf-viewer': 'Document',
  'application/[id]': 'Application',
  'apply/[jobId]/index': 'Apply',
  'apply/[jobId]/form': 'Application form',
  'apply/[jobId]/upload': 'Upload your CV',
  'dev-ui': 'Dev UI',
} as const;

export type PushedScreen = keyof typeof PUSHED_SCREEN_TITLES;
