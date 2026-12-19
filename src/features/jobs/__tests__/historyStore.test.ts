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
