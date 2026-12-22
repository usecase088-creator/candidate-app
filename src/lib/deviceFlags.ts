// Small one-way "has this happened on this device" flags (first-run hints). Plain JSON file in the app's documents
// folder through expo-file-system (already a dependency), not the keychain: SecureStore is for tokens only
// (CLAUDE.md), and these are not secrets. Never throws: a hint that plays twice is better than a crash.
import { File, Paths } from 'expo-file-system';

export type DeviceFlag = 'refreshHint';

const FILE_NAME = 'device-flags.json';
const file = () => new File(Paths.document, FILE_NAME);

async function readAll(): Promise<Partial<Record<DeviceFlag, true>>> {
  try {
    const f = file();
    if (!f.exists) return {};
    const parsed: unknown = JSON.parse(await f.text());
    return parsed && typeof parsed === 'object' ? (parsed as Partial<Record<DeviceFlag, true>>) : {};
  } catch {
    return {};
  }
}

export async function getDeviceFlag(flag: DeviceFlag): Promise<boolean> {
  return (await readAll())[flag] === true;
}

export async function setDeviceFlag(flag: DeviceFlag): Promise<void> {
  try {
    const flags = await readAll();
    await file().write(JSON.stringify({ ...flags, [flag]: true }));
  } catch {
    // Best effort.
  }
}
