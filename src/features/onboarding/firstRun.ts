// D36 item 8 (client approved 2026-12-20): the first-time setup. It is shown once per install, on Home, and keeps the
// role and city picked there (on this phone only: not a secret, not personal data, just two search words).
import { create } from 'zustand';

import { useFilterStore } from '@/features/jobs/filterStore';
import { secureStorage } from '@/lib/secureStorage';

export const FIRST_RUN_DONE_KEY = 'firstRun.done';
export const FIRST_RUN_PREFS_KEY = 'firstRun.prefs';

export type FirstRunPrefs = { category: string | null; city: string };

type State = {
  /** unknown: not read yet; needed: show the setup on Home; done: Skip or Continue was pressed (now or before). */
  status: 'unknown' | 'needed' | 'done';
  prefs: FirstRunPrefs | null;
  /** Opened once in this app session: closing it with Back leaves it closed until the next start (no loop). */
  opened: boolean;
};

export const useFirstRun = create<State>()(() => ({ status: 'unknown', prefs: null, opened: false }));

function parsePrefs(raw: string | null): FirstRunPrefs | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<FirstRunPrefs>;
    const category = typeof v.category === 'string' && v.category ? v.category : null;
    const city = typeof v.city === 'string' ? v.city : '';
    return category || city ? { category, city } : null;
  } catch {
    return null;
  }
}

/** Puts the picks into the search store (Home's category chip, the Search city), where nothing is set yet. Once, at Continue. */
export function applyFirstRunPrefs(): void {
  const prefs = useFirstRun.getState().prefs;
  if (!prefs) return;
  const s = useFilterStore.getState();
  if (s.category === null && prefs.category) s.setCategory(prefs.category);
  if (!s.city && prefs.city) s.setCity(prefs.city);
}

/** Once at start (root layout). Reading fails: treat as done, so the setup never blocks the app. */
export async function loadFirstRun(): Promise<void> {
  if (useFirstRun.getState().status !== 'unknown') return;
  try {
    const [done, prefs] = await Promise.all([
      secureStorage.getItem(FIRST_RUN_DONE_KEY),
      secureStorage.getItem(FIRST_RUN_PREFS_KEY),
    ]);
    // Review 2026-12-20: read back as Search's defaults only. The fields got the picks once, at Continue; putting
    // them back on every start (or sign-out) brought back a role or city the user had cleared.
    useFirstRun.setState({ status: done === '1' ? 'done' : 'needed', prefs: parsePrefs(prefs) });
  } catch {
    useFirstRun.setState({ status: 'done' });
  }
}

/** Continue (with picks) or Skip (null). Never shown again. */
export async function finishFirstRun(prefs: FirstRunPrefs | null): Promise<void> {
  const kept = prefs && (prefs.category || prefs.city) ? prefs : null;
  useFirstRun.setState({ status: 'done', prefs: kept });
  applyFirstRunPrefs();
  try {
    await secureStorage.setItem(FIRST_RUN_DONE_KEY, '1');
    if (kept) await secureStorage.setItem(FIRST_RUN_PREFS_KEY, JSON.stringify(kept));
  } catch {
    // Not stored: the setup may show once more on the next start. Nothing else depends on it.
  }
}
