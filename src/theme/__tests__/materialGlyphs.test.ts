// The glyph table must stay in step with expo-symbols and with the icons the app names (client 2026-12-21: icons
// drawn synchronously, so none pops in a frame late).
import fs from 'node:fs';
import path from 'node:path';

import { MATERIAL_GLYPHS, materialGlyph } from '../materialGlyphs';

const symbolsPath = path.join(
  path.dirname(require.resolve('expo-symbols/package.json')),
  'build/android/symbols.json',
);
const symbols = JSON.parse(fs.readFileSync(symbolsPath, 'utf8')) as Record<string, number>;

function sourceFiles(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== '__tests__') sourceFiles(p, out);
    } else if (/\.tsx?$/.test(entry.name)) out.push(p);
  }
  return out;
}

it('every codepoint is the one expo-symbols ships', () => {
  for (const [name, code] of Object.entries(MATERIAL_GLYPHS)) expect([name, code]).toEqual([name, symbols[name]]);
});

it('every Material Symbol the app names has a glyph here', () => {
  const named = new Set<string>();
  for (const file of sourceFiles(path.join(__dirname, '..', '..'))) {
    const text = fs.readFileSync(file, 'utf8');
    for (const m of text.matchAll(/android: '([a-z_0-9]+)'/g)) named.add(m[1]);
  }
  expect(named.size).toBeGreaterThan(50);
  const missing = [...named].filter((n) => !(n in MATERIAL_GLYPHS));
  expect(missing).toEqual([]);
});

it('materialGlyph gives the character, or null for an unlisted name', () => {
  expect(materialGlyph('home')).toBe(String.fromCharCode(0xe88a));
  expect(materialGlyph('no_such_icon')).toBeNull();
});
