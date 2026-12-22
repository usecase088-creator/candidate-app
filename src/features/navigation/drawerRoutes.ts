// Where the drawer rows go. Tab routes pop back to the tabs that are already there (review of 6b83470, bug 1: a
// `push` from a pushed screen stacked a second copy of the tabs); pushed screens are navigated to, so tapping the row
// of the screen you are on does not stack a copy.
import { router } from 'expo-router';

import { MY_JOBS_APPLIED } from '@/features/applications/afterApply';

type Href = Parameters<typeof router.navigate>[0];

export const MY_JOBS_INTERVIEWS = { pathname: '/applications', params: { view: 'interviews' } } as const;
export const MY_JOBS_SAVED = { pathname: '/applications', params: { view: 'saved' } } as const;

/** Back to the tabs and onto `href`; with nothing pushed (`dismissTo` would do nothing) navigate instead. */
export function goToTab(href: Href): void {
  if (router.canDismiss()) router.dismissTo(href);
  else router.navigate(href);
}

export function goToPushed(href: Href): void {
  router.navigate(href);
}

export const DRAWER_ROUTES = {
  home: () => goToTab('/'),
  search: () => goToTab('/search'),
  // D36 item 2: saved jobs live in My jobs → Saved (the Profile hub's "Saved jobs" row goes there too).
  saved: () => goToTab(MY_JOBS_SAVED),
  gov: () => goToPushed('/gov-jobs'),
  intl: () => goToPushed('/intl-jobs'),
  myjobs: () => goToTab(MY_JOBS_APPLIED),
  interviews: () => goToTab(MY_JOBS_INTERVIEWS),
  notifications: () => goToPushed('/notifications'),
  cv: () => goToPushed('/cv-preview'),
  profile: () => goToTab('/profile'),
  settings: () => goToPushed('/settings'),
} as const;

export type DrawerRouteKey = keyof typeof DRAWER_ROUTES;
