// Raj 2026-12-30: the long dash in descriptions ("across India — salary disclosed") reads as machine-written. No text the
// app shows may use it. Comments may; the CV model still recognises one coming from saved data.
import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';

const SRC = join(__dirname, '../..');
const ALLOWED = new Set(["const shown = (v: string) => v !== '' && v !== '0' && v !== '-' && v !== '—';"]);

const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory()
      ? e.name === '__tests__'
        ? []
        : files(join(dir, e.name))
      : /\.tsx?$/.test(e.name)
        ? [join(dir, e.name)]
        : [],
  );

it('no long dash in any text the app shows', () => {
  const found = files(SRC).flatMap((file) =>
    readFileSync(file, 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .split(/\r?\n/)
      .map((line) => line.replace(/(^|\s)\/\/.*$/, '').trim())
      .filter((line) => /[—―]|\\u2014/.test(line) && !ALLOWED.has(line))
      .map((line) => `${file.slice(SRC.length + 1)}: ${line}`),
  );
  expect(found).toEqual([]);
});
