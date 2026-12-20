import * as SecureStore from 'expo-secure-store';

import { secureStorage } from '@/lib/secureStorage';

import { useFilterStore } from '../filterStore';
import { HISTORY_KEY, MAX_SEARCHES, MAX_VIEWED, useHistoryStore } from '../historyStore';

const fake = SecureStore as typeof SecureStore & { __reset: () => void };

beforeEach(() => {
  fake.__reset();
  useHistoryStore.getState().clear();
});

describe('history store (D36 items 4 and 16)', () => {
  it('keeps recent searches newest first, without duplicates (case-insensitive) or blanks', () => {
    const { addSearch } = useHistoryStore.getState();
    addSearch('Nurse');
    addSearch('  ');
    addSearch('Cardiologist');
    addSearch('nurse');
    expect(useHistoryStore.getState().searches).toEqual(['nurse', 'Cardiologist']);
  });

  it(`keeps at most ${MAX_SEARCHES} searches and ${MAX_VIEWED} viewed jobs`, () => {
    const { addSearch, addViewed } = useHistoryStore.getState();
    for (let i = 0; i < 20; i++) {
      addSearch(`role ${i}`);
      addViewed(`job${i}`);
    }
    expect(useHistoryStore.getState().searches).toHaveLength(MAX_SEARCHES);
    expect(useHistoryStore.getState().searches[0]).toBe('role 19');
    expect(useHistoryStore.getState().viewed).toHaveLength(MAX_VIEWED);
    expect(useHistoryStore.getState().viewed[0]).toBe('job19');
  });

  it('a job opened again moves to the front', () => {
    const { addViewed } = useHistoryStore.getState();
    addViewed('a');
    addViewed('b');
    addViewed('a');
    expect(useHistoryStore.getState().viewed).toEqual(['a', 'b']);
  });

  it('is saved on the device and read back on the next start', async () => {
    useHistoryStore.getState().addSearch('Nurse');
    useHistoryStore.getState().addViewed('j1');
    await new Promise((r) => setTimeout(r, 0));
    expect(JSON.parse((await secureStorage.getItem(HISTORY_KEY)) ?? '{}')).toEqual({
      searches: ['Nurse'],
      viewed: ['j1'],
    });
    useHistoryStore.setState({ searches: [], viewed: [], hydrated: false });
    await useHistoryStore.getState().hydrate();
    expect(useHistoryStore.getState()).toMatchObject({ searches: ['Nurse'], viewed: ['j1'], hydrated: true });
  });

  // Review of e74ba69 (bug 4): a job opened before the stored lists were read (a cold start from a push) wrote a
  // one-item list over them, and a sign-out during the read let the old lists come back.
  it('a job opened before the stored lists are read is added to them, not written over them', async () => {
    await secureStorage.setItem(HISTORY_KEY, JSON.stringify({ searches: ['Nurse'], viewed: ['old'] }));
    useHistoryStore.setState({ searches: [], viewed: [], hydrated: false });
    useHistoryStore.getState().addViewed('new');
    await useHistoryStore.getState().hydrate();
    expect(useHistoryStore.getState()).toMatchObject({ searches: ['Nurse'], viewed: ['new', 'old'] });
    await new Promise((r) => setTimeout(r, 0));
    expect(JSON.parse((await secureStorage.getItem(HISTORY_KEY)) ?? '{}')).toEqual({
      searches: ['Nurse'],
      viewed: ['new', 'old'],
    });
  });

  it('a sign-out while the lists are being read: they do not come back', async () => {
    await secureStorage.setItem(HISTORY_KEY, JSON.stringify({ searches: ['Nurse'], viewed: ['old'] }));
    useHistoryStore.setState({ searches: [], viewed: [], hydrated: false });
    const reading = useHistoryStore.getState().hydrate();
    useHistoryStore.getState().clear();
    await reading;
    expect(useHistoryStore.getState()).toMatchObject({ searches: [], viewed: [] });
    await new Promise((r) => setTimeout(r, 0));
    expect(await secureStorage.getItem(HISTORY_KEY)).toBeNull();
  });

  it('a broken stored value is ignored', async () => {
    await secureStorage.setItem(HISTORY_KEY, '{not json');
    await useHistoryStore.getState().hydrate();
    expect(useHistoryStore.getState()).toMatchObject({ searches: [], viewed: [], hydrated: true });
  });

  it('sign-out (filter store resetAll) clears the history and its stored copy', async () => {
    useHistoryStore.getState().addSearch('Nurse');
    useFilterStore.getState().resetAll();
    expect(useHistoryStore.getState().searches).toEqual([]);
    await new Promise((r) => setTimeout(r, 0));
    expect(await secureStorage.getItem(HISTORY_KEY)).toBeNull();
  });
});
