import { fakeFiles, resetFakeFiles } from '@/test/fakeFileSystem';

import { getDeviceFlag, setDeviceFlag } from '../deviceFlags';

jest.mock('expo-file-system', () => jest.requireActual('@/test/fakeFileSystem').fakeFileSystemModule);

beforeEach(() => resetFakeFiles());

describe('deviceFlags', () => {
  it('a flag never set reads false', async () => {
    await expect(getDeviceFlag('refreshHint')).resolves.toBe(false);
  });

  it('a set flag reads true on the next read, from a plain file (not the keychain)', async () => {
    await setDeviceFlag('refreshHint');
    await expect(getDeviceFlag('refreshHint')).resolves.toBe(true);
    const stored = [...fakeFiles.entries()].find(([k]) => k.endsWith('device-flags.json'));
    expect(stored).toBeDefined();
    expect(JSON.parse(stored![1])).toEqual({ refreshHint: true });
  });

  it('a corrupt file reads as no flags instead of throwing', async () => {
    fakeFiles.set('file:///docs/device-flags.json', '{oops');
    await expect(getDeviceFlag('refreshHint')).resolves.toBe(false);
    await expect(setDeviceFlag('refreshHint')).resolves.toBeUndefined();
    await expect(getDeviceFlag('refreshHint')).resolves.toBe(true);
  });
});
