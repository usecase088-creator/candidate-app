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

/** The read of the stored lists while it runs, so callers share it. */
let reading: Promise<void> | null = null;
/** Bumped by clear(): a read that started before it is stale. */
let generation = 0;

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
  hydrate: () => {
    if (get().hydrated) return Promise.resolve();
    if (reading) return reading;
    // Review of e74ba69 (bug 4): a sign-out (clear) during the read makes this read stale; its lists are dropped.
    const started = generation;
    reading = (async () => {
      let stored: { searches?: unknown; viewed?: unknown } = {};
      try {
        const raw = await secureStorage.getItem(HISTORY_KEY);
        if (raw) stored = JSON.parse(raw) as typeof stored;
      } catch {
        stored = {};
      }
      if (started !== generation) {
        set({ hydrated: true });
        return;
      }
      // Anything added before the read finished comes first, and the merged lists are written back (an early add
      // does not write on its own, so it cannot replace the stored lists).
      const searches = [...get().searches, ...strings(stored.searches)];
      const viewed = [...get().viewed, ...strings(stored.viewed)];
      const next = {
        searches: uniqueBy(searches, (s) => s.toLowerCase()).slice(0, MAX_SEARCHES),
        viewed: uniqueBy(viewed, (s) => s).slice(0, MAX_VIEWED),
      };
      set({ ...next, hydrated: true });
      save(next);
    })().finally(() => {
      reading = null;
    });
    return reading;
  },
  addSearch: (text) => {
    const t = text.trim();
    if (!t) return;
    const searches = uniqueBy([t, ...get().searches], (s) => s.toLowerCase()).slice(0, MAX_SEARCHES);
    set({ searches });
    persist();
  },
  addViewed: (jobId) => {
    const viewed = uniqueBy([jobId, ...get().viewed], (s) => s).slice(0, MAX_VIEWED);
    set({ viewed });
    persist();
  },
  clearSearches: () => {
    set({ searches: [] });
    persist();
  },
  clear: () => {
    generation += 1;
    set({ searches: [], viewed: [] });
    void secureStorage.deleteItem(HISTORY_KEY);
  },
}));

/** After a change: write the lists, or, before they were read, read them first (the read writes the merge). */
function persist() {
  const { hydrated, searches, viewed, hydrate } = useHistoryStore.getState();
  if (hydrated) save({ searches, viewed });
  else void hydrate();
}

function uniqueBy(list: string[], key: (s: string) => string): string[] {
  const seen = new Set<string>();
  return list.filter((s) => {
    const k = key(s);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}
