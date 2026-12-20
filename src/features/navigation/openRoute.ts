// One way to open a route from a link (notification rows, push taps). Review of 6b83470 (bug 1): `push` of a tab
// route from a pushed screen (Notifications) stacked a second copy of the tabs over it, so Back led through stale
// screens. Tab routes now pop back to the tabs already there; My jobs opens on its Applied part (UX 6). Other routes
// (a job, an application, a PDF) are pushed as before.
import type { useRouter } from 'expo-router';

import { MY_JOBS_APPLIED } from '@/features/applications/afterApply';

const TAB_ROUTES = new Set(['/', '/search', '/profile']);

type AppRouter = ReturnType<typeof useRouter>;

type Nav = Pick<AppRouter, 'push' | 'navigate' | 'dismissTo' | 'canDismiss'>;

/** Back to the tabs and onto `href`: pops pushed screens; with none (a push tap on a tab) `dismissTo` does nothing. */
function toTab(router: Nav, href: Parameters<AppRouter['navigate']>[0]): void {
  if (router.canDismiss()) router.dismissTo(href);
  else router.navigate(href);
}

export function openRoute(router: Nav, route: string): void {
  if (route === '/applications') toTab(router, MY_JOBS_APPLIED);
  else if (TAB_ROUTES.has(route)) toTab(router, route as never);
  else router.push(route as never);
}
