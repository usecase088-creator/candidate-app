// The CV as a printable A4 page for expo-print. Client review 2026-12-18: "a professional, recruiter-ready resume
// instead of a webpage". So: one column in reading order (ATS-friendly), a plain masthead, small uppercase section
// titles in the brand blue with a hairline rule, entries with the dates on the right, skills as plain text. No
// gradient, badge, icons, tiles, chips or rounded frame. Every value is escaped: names and summaries are typed by users.
import type { Cv, CvItem, CvSection } from './cvModel';

const ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};
export const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ESCAPES[c] ?? c);

const lines = (s: string) => escapeHtml(s).replace(/\n/g, '<br/>');
const plain = (list: string[] | undefined, sep = ', ') => escapeHtml((list ?? []).join(sep));

/** An entry: title and the dates on the right, organisation line, details, description, key procedures. */
function entry(i: CvItem): string {
  const details = i.chips && i.chips.length > 0 ? `<div class="meta">${plain(i.chips, ' · ')}</div>` : '';
  const key =
    i.keyChips && i.keyChips.length > 0 ? `<div class="meta">Key procedures: ${plain(i.keyChips)}</div>` : '';
  return `<div class="entry">
    <div class="row"><div class="h">${escapeHtml(i.heading)}</div>${
      i.tag ? `<div class="when">${escapeHtml(i.tag)}</div>` : ''
    }</div>
    ${i.sub ? `<div class="sub">${escapeHtml(i.sub)}</div>` : ''}
    ${details}
    ${i.body ? `<p>${lines(i.body)}</p>` : ''}
    ${key}
  </div>`;
}

function sectionBody(s: CvSection): string {
  switch (s.kind) {
    case 'registration':
      return s.items
        .map((i) => `<div class="kv"><span>${escapeHtml(i.heading)}</span>${escapeHtml(i.tag ?? '')}</div>`)
        .join('');
    case 'procedures':
      return `<div class="procs">${s.items
        .map((i) => `<div>${escapeHtml(i.heading)}${i.tag ? ` — ${escapeHtml(i.tag)}` : ''}</div>`)
        .join('')}</div>`;
    case 'skills':
      return s.items
        .map((i) => `<div class="kv"><span>${escapeHtml(i.heading)}</span>${plain(i.chips)}</div>`)
        .join('');
    case 'systems':
    case 'languages':
      return s.items.map((i) => `<p class="text">${plain(i.chips)}</p>`).join('');
    case 'availability':
      return s.items
        .map((i) => `<p class="text">${i.heading ? escapeHtml(i.heading) : `Preferred: ${plain(i.chips)}`}</p>`)
        .join('');
    default:
      return s.items.map(entry).join('');
  }
}

function section(title: string, body: string): string {
  return `<section><h2>${escapeHtml(title)}</h2>${body}</section>`;
}

function cvSection(s: CvSection): string {
  const stats =
    s.stats && s.stats.length > 0
      ? `<p class="figures">${s.stats.map(([k, v]) => `${escapeHtml(k)} ${escapeHtml(v)}`).join(' · ')}</p>`
      : '';
  const notes = s.notes ? `<p class="figures">${s.notes.map(escapeHtml).join(' · ')}</p>` : '';
  return section(s.title, `${stats}${sectionBody(s)}${notes}`);
}

const STYLE = `
  @page { size: A4; margin: 14mm; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { margin: 0; font-family: Inter, -apple-system, Roboto, Helvetica, Arial, sans-serif; color: #0A121F; font-size: 10.5pt; line-height: 1.45; }
  h1 { margin: 0; font-size: 20pt; font-weight: 700; letter-spacing: -0.02em; color: #0D172F; }
  .title { margin-top: 2px; font-size: 11pt; font-weight: 500; color: #1F2937; }
  .c { white-space: nowrap; }
  .contact, .figs { margin-top: 3px; font-size: 10pt; color: #3B4558; }
  .rule { height: 0; border-top: 1.5px solid #326AD9; margin: 10px 0 2px; }
  section { margin-top: 14px; }
  h2 { margin: 0 0 6px; padding-bottom: 3px; border-bottom: 1px solid #D4DAE1; font-size: 9.5pt; font-weight: 700; text-transform: uppercase; letter-spacing: 0.12em; color: #2A5BC4; break-after: avoid; page-break-after: avoid; }
  .entry { margin-bottom: 9px; break-inside: avoid; page-break-inside: avoid; }
  .row { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; }
  .h { font-size: 11pt; font-weight: 600; }
  .when { flex-shrink: 0; font-size: 10pt; font-weight: 500; color: #3B4558; white-space: nowrap; }
  .sub { font-size: 10pt; color: #1F2937; }
  .meta { margin-top: 1px; font-size: 9.5pt; color: #3B4558; }
  p { margin: 3px 0 0; font-size: 10.5pt; color: #0A121F; }
  p.text { margin: 0 0 2px; }
  p.figures { margin: 0 0 6px; font-size: 9.5pt; color: #3B4558; }
  .summary { margin: 0; font-size: 10.5pt; line-height: 1.45; }
  .kv { display: flex; font-size: 10pt; margin-bottom: 2px; }
  .kv span { flex-shrink: 0; width: 120px; color: #3B4558; }
  .procs { column-count: 2; column-gap: 24px; font-size: 10pt; }
  .procs div { break-inside: avoid; margin-bottom: 2px; }
`;

export function buildCvHtml(cv: Cv): string {
  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/>
<title>${escapeHtml(cv.name)} - CV</title>
<style>${STYLE}</style></head>
<body>
  <header>
    <h1>${escapeHtml(cv.name)}</h1>
    ${cv.titleLine ? `<div class="title">${escapeHtml(cv.titleLine)}</div>` : ''}
    ${
      cv.contact.length > 0
        ? `<div class="contact">${cv.contact.map((c) => `<span class="c">${escapeHtml(c)}</span>`).join(' · ')}</div>`
        : ''
    }
    ${cv.figures.length > 0 ? `<div class="figs">${plain(cv.figures, ' · ')}</div>` : ''}
  </header>
  <div class="rule"></div>
  ${cv.summary ? section('Professional Summary', `<p class="summary">${lines(cv.summary)}</p>`) : ''}
  ${cv.sections.map(cvSection).join('')}
</body></html>`;
}
