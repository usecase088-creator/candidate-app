// D36 items 4 and 16: recent searches (Search, ready to type) and recently opened jobs (Home, "Continue where you left
// off"). Kept on this device only, through the app's one storage wrapper (no new library); cleared on sign-out together
// with the filter store, so the next user starts clean. Small lists: a few hundred bytes.
import { create } from 'zustand';

import { secureStorage } from '@/lib/secureStorage';

export const HISTORY_KEY = 'jobs.history.v1';
export const MAX_SEARCHES = 8;
export const MAX_VIEWED = 10;

type State = { searches: string[]; viewed: string[]; hydrated: boolean };
type Actions = {
  /** Reads the stored lists once per app start (later calls do nothing). */
  hydrate: () => Promise<void>;
  addSearch: (text: string) => void;
  addViewed: (jobId: string) => void;
  /** "Clear" next to Recent searches (review 2026-12-20): the searches only; recently viewed jobs stay. */
  clearSearches: () => void;
  clear: () => void;
};

const strings = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((s): s is string => typeof s === 'string') : [];

function save(s: Pick<State, 'searches' | 'viewed'>) {
  void secureStorage
    .setItem(HISTORY_KEY, JSON.stringify({ searches: s.searches, viewed: s.viewed }))
    .catch(() => {
      // History is a convenience: a failed write is not worth an error.
    });
}

export const useHistoryStore = create<State & Actions>()((set, get) => ({
  searches: [],
  viewed: [],
  hydrated: false,
  hydrate: async () => {
    if (get().hydrated) return;
    let stored: { searches?: unknown; viewed?: unknown } = {};
    try {
      const raw = await secureStorage.getItem(HISTORY_KEY);
      if (raw) stored = JSON.parse(raw) as typeof stored;
    } catch {
      stored = {};
    }
    // Anything added before the read finished comes first.
    const searches = [...get().searches, ...strings(stored.searches)];
    const viewed = [...get().viewed, ...strings(stored.viewed)];
    set({
      searches: uniqueBy(searches, (s) => s.toLowerCase()).slice(0, MAX_SEARCHES),
      viewed: uniqueBy(viewed, (s) => s).slice(0, MAX_VIEWED),
      hydrated: true,
    });
  },
  addSearch: (text) => {
    const t = text.trim();
    if (!t) return;
    const searches = uniqueBy([t, ...get().searches], (s) => s.toLowerCase()).slice(0, MAX_SEARCHES);
    set({ searches });
    save({ searches, viewed: get().viewed });
  },
  addViewed: (jobId) => {
    const viewed = uniqueBy([jobId, ...get().viewed], (s) => s).slice(0, MAX_VIEWED);
    set({ viewed });
    save({ searches: get().searches, viewed });
  },
  clearSearches: () => {
    set({ searches: [] });
    save({ searches: [], viewed: get().viewed });
  },
  clear: () => {
    set({ searches: [], viewed: [] });
    void secureStorage.deleteItem(HISTORY_KEY);
  },
}));

function uniqueBy(list: string[], key: (s: string) => string): string[] {
  const seen = new Set<string>();
  return list.filter((s) => {
    const k = key(s);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}
