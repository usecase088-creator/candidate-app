// Home's signed-in greeting (D36 item 10): "Hi, <first name>". Review 2026-12-20: many candidates are doctors, and
// "Dr. Priya Sharma" was greeted "Hi, Dr."; titles are skipped. A name saved in capitals is shown in title case.
const TITLES = new Set(['dr', 'prof', 'mr', 'mrs', 'ms', 'miss', 'shri', 'smt', 'sri']);

const isTitle = (word: string) => TITLES.has(word.replace(/\.$/, '').toLowerCase());

/** "Priya" from "PRIYA" or "priya"; a mixed-case name ("McDonald") stays as written. */
function tidy(word: string): string {
  const mixed = word !== word.toUpperCase() && word !== word.toLowerCase();
  return mixed ? word : word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
}

export function greetingOf(name: string | null | undefined): string {
  const first = (name ?? '')
    .trim()
    .split(/\s+/)
    .find((w) => w && !isTitle(w));
  return first ? `Hi, ${tidy(first)}` : 'Hi there';
}
