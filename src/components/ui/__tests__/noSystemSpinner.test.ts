// Client point 6 (premium loader): every wait in the app shows our Loader, never the grey system spinner.
// Guards against an `ActivityIndicator` coming back in a screen or component.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

const SRC = path.resolve(__dirname, '../../..');

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return name === '__tests__' ? [] : sourceFiles(full);
    return /\.tsx?$/.test(name) ? [full] : [];
  });
}

it('no app code renders the system ActivityIndicator (use Loader from components/ui/Loader)', () => {
  const offenders = sourceFiles(SRC)
    .filter((f) => !f.includes(`${path.sep}test${path.sep}`))
    .filter((f) => /\bActivityIndicator\b/.test(readFileSync(f, 'utf8').replace(/\/\/.*|\/\*[\s\S]*?\*\//g, '')))
    .map((f) => path.relative(SRC, f));
  expect(offenders).toEqual([]);
});
