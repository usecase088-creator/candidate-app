// The CV as a printable A4 page for expo-print, laid out like the website's CvDocument (components/cv/CvDocument.tsx),
// which the website prints for "Download PDF": a navy gradient header with the "Doctor CV" badge and a credentials box,
// a strip of four figures, then a wide main column and a sidebar. Every value is escaped: names and summaries are typed
// by users. Colours are the website's (oklch converted to hex), as in src/theme/tokens.ts.
import type { Cv, CvContactKind, CvItem, CvSection, CvSectionKind } from './cvModel';

const ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};
export const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ESCAPES[c] ?? c);

// Lucide outlines (the website's icon set), drawn inline so the printed page needs no network.
const svg = (paths: string, size: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;

const CONTACT_ICONS: Record<CvContactKind, string> = {
  email: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
  phone:
    '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
  location: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
};

const STETHOSCOPE =
  '<path d="M4.8 2.3A.3.3 0 1 0 5 2H4a2 2 0 0 0-2 2v5a6 6 0 0 0 12 0V4a2 2 0 0 0-2-2h-1a.2.2 0 1 0 .3.3"/><path d="M8 15v1a6 6 0 0 0 12 0v-4"/><circle cx="20" cy="10" r="2"/>';
const FILE_CHECK =
  '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="m9 15 2 2 4-4"/>';

/** Website CVSection icons. */
const SECTION_ICONS: Record<CvSectionKind, string> = {
  experience: '<rect width="20" height="14" x="2" y="7" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
  publications: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
  procedures: STETHOSCOPE,
  highlights: '<circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/>',
  registration:
    '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
  education: '<path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/>',
  skills:
    '<path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/>',
  certifications: FILE_CHECK,
  systems: FILE_CHECK,
  languages:
    '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
  availability:
    '<path d="M21 7.5V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h3.5"/><path d="M16 2v4M8 2v4M3 10h5"/><circle cx="16" cy="16" r="6"/><path d="M16 14v2l1 1"/>',
};

const lines = (s: string) => escapeHtml(s).replace(/\n/g, '<br/>');

function chips(list: string[] | undefined, cls: string): string {
  if (!list || list.length === 0) return '';
  return `<div class="chips">${list.map((c) => `<span class="${cls}">${escapeHtml(c)}</span>`).join('')}</div>`;
}

/** Main-column entry: a card; experience gets the brand bar on the left and its key procedures as dark chips. */
function mainItem(i: CvItem, s: CvSection): string {
  const bar = s.kind === 'experience' ? ' bar' : '';
  const head = `${i.heading ? `<div class="h">${escapeHtml(i.heading)}</div>` : ''}${
    i.sub ? `<div class="sub">${escapeHtml(i.sub)}</div>` : ''
  }`;
  return `<article class="card${bar}">
    <div class="row"><div>${head}</div>${i.tag ? `<span class="pill">${escapeHtml(i.tag)}</span>` : ''}</div>
    ${chips(i.chips, 'chip')}
    ${i.body ? `<p>${lines(i.body)}</p>` : ''}
    ${chips(i.keyChips, 'key')}
  </article>`;
}

/** Sidebar entry: label/value rows for Registration, plain lines for Availability, small boxes for the rest. */
function sideItem(i: CvItem, s: CvSection): string {
  if (s.kind === 'registration') {
    return `<div class="kv"><span>${escapeHtml(i.heading)}</span><b>${escapeHtml(i.tag ?? '')}</b></div>`;
  }
  if (!i.heading && !i.sub && !i.tag) return chips(i.chips, s.kind === 'skills' ? 'soft' : 'chip');
  if (s.kind === 'availability') return `<div class="line">${escapeHtml(i.heading)}</div>`;
  return `<div class="box">${i.heading ? `<div class="h small">${escapeHtml(i.heading)}</div>` : ''}${
    i.sub ? `<div class="meta">${escapeHtml(i.sub)}</div>` : ''
  }${i.tag ? `<div class="meta">${escapeHtml(i.tag)}</div>` : ''}${chips(i.chips, 'chip')}</div>`;
}

function sectionBody(s: CvSection): string {
  if (s.kind === 'registration') return `<div class="box">${s.items.map((i) => sideItem(i, s)).join('')}</div>`;
  if (s.kind === 'procedures') {
    const rows = s.items.map(
      (i) => `<div class="proc"><span>${escapeHtml(i.heading)}</span><b>${escapeHtml(i.tag ?? '')}</b></div>`,
    );
    return `<div class="grid2">${rows.join('')}</div>`;
  }
  return s.items.map((i) => (s.column === 'main' ? mainItem(i, s) : sideItem(i, s))).join('');
}

function section(s: CvSection): string {
  const stats = s.stats
    ? `<div class="stats">${s.stats
        .map(([k, v]) => `<div><small>${escapeHtml(k)}</small><b>${escapeHtml(v)}</b></div>`)
        .join('')}</div>`
    : '';
  const notes = s.notes ? `<div class="notes">${s.notes.map((n) => `<span>${escapeHtml(n)}</span>`).join('')}</div>` : '';
  return `<section>
    <h3 class="sh"><span class="ico">${svg(SECTION_ICONS[s.kind], 11)}</span>${escapeHtml(s.title)}</h3>
    ${stats}${sectionBody(s)}${notes}
  </section>`;
}

const STYLE = `
  @page { margin: 12mm; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { margin: 0; font-family: Inter, -apple-system, Roboto, Helvetica, Arial, sans-serif; color: #0A121F; font-size: 10pt; line-height: 1.45; }
  .doc { border: 1px solid #D4DAE1; border-radius: 16px; overflow: hidden; }
  header { position: relative; background: linear-gradient(135deg, #0A1328, #152B4E 55%, #326AD9); color: #F7FBFD; padding: 22px 24px 24px; display: flex; justify-content: space-between; gap: 18px; }
  .accent { height: 4px; background: #DEA143; }
  .badge svg, .ci svg { vertical-align: -1px; margin-right: 4px; }
  .badge { display: inline-block; padding: 3px 10px; border-radius: 999px; background: rgba(255,255,255,.1); border: 1px solid rgba(255,255,255,.15); font-size: 8pt; font-weight: 500; }
  h1 { margin: 12px 0 0; font-size: 22pt; font-weight: 600; letter-spacing: -0.01em; }
  .title { margin-top: 2px; font-size: 10pt; opacity: .9; }
  .summary { margin: 10px 0 0; font-size: 9.5pt; opacity: .85; }
  .contact { margin-top: 12px; font-size: 8.5pt; opacity: .9; }
  .contact .ci { display: inline-block; margin: 0 16px 3px 0; white-space: nowrap; }
  .creds { min-width: 170px; align-self: flex-start; padding: 10px 12px; border-radius: 14px; background: rgba(255,255,255,.1); border: 1px solid rgba(255,255,255,.15); font-size: 8.5pt; }
  .creds div { display: flex; justify-content: space-between; gap: 12px; margin: 3px 0; }
  .creds span { opacity: .7; }
  .metrics { display: flex; background: #F2F8FC; border-bottom: 1px solid #D4DAE1; padding: 6px 12px; }
  .metrics div { flex: 1; padding: 6px 12px; border-right: 1px solid #D4DAE1; }
  .metrics div:last-child { border-right: 0; }
  small { display: block; font-size: 7pt; font-weight: 600; text-transform: uppercase; letter-spacing: .06em; color: #596475; }
  .metrics b { display: block; margin-top: 2px; font-size: 14pt; font-weight: 600; }
  .cols { display: flex; gap: 18px; padding: 18px 20px; }
  .main { flex: 1.4; min-width: 0; }
  .side { flex: 0.6; min-width: 0; border-left: 1px solid #D4DAE1; padding-left: 16px; }
  section { margin-bottom: 16px; }
  h3 { display: flex; align-items: center; gap: 7px; margin: 0 0 8px; font-size: 8pt; font-weight: 600; text-transform: uppercase; letter-spacing: .12em; color: #0D172F; }
  h3::after { content: ""; flex: 1; height: 1px; background: #D4DAE1; }
  .ico { display: inline-flex; align-items: center; justify-content: center; width: 18px; height: 18px; border-radius: 5px; background: #E1F0FF; color: #326AD9; }
  .card { position: relative; border: 1px solid #D4DAE1; border-radius: 10px; padding: 10px 12px; margin-bottom: 8px; page-break-inside: avoid; }
  .card.bar { padding-left: 18px; }
  .card.bar::before { content: ""; position: absolute; left: 0; top: 0; bottom: 0; width: 4px; background: #326AD9; }
  .row { display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; }
  .h { font-size: 10.5pt; font-weight: 600; }
  .h.small { font-size: 9pt; }
  .sub { margin-top: 1px; font-size: 9pt; font-weight: 500; color: #0D172F; }
  .meta { font-size: 8pt; color: #596475; }
  .pill { white-space: nowrap; padding: 2px 9px; border-radius: 999px; background: #E1F0FF; color: #0D172F; font-size: 8pt; font-weight: 600; }
  p { margin: 6px 0 0; font-size: 9pt; color: #3B4558; }
  .chips { margin-top: 6px; }
  .chips span { display: inline-block; margin: 0 4px 4px 0; padding: 2px 8px; border-radius: 999px; font-size: 7.5pt; }
  .chip { border: 1px solid #D4DAE1; background: #F2F8FC; color: #3B4558; }
  .soft { background: #E1F0FF; color: #0D172F; font-weight: 600; }
  .key { background: #0D172F; color: #F7FBFD; font-weight: 500; }
  .stats { display: flex; gap: 8px; margin-bottom: 8px; }
  .stats div { flex: 1; border: 1px solid #D4DAE1; background: #F2F8FC; border-radius: 10px; padding: 7px 10px; }
  .stats b { display: block; margin-top: 2px; font-size: 12pt; font-weight: 600; color: #326AD9; }
  .notes { font-size: 7.5pt; color: #596475; }
  .notes span { margin-right: 10px; }
  .grid2 { display: flex; flex-wrap: wrap; gap: 6px; }
  .proc { width: calc(50% - 3px); display: flex; justify-content: space-between; border: 1px solid #D4DAE1; background: #F2F8FC; border-radius: 8px; padding: 5px 9px; font-size: 8.5pt; }
  .proc b { color: #326AD9; }
  .box { border: 1px solid #D4DAE1; border-radius: 8px; padding: 6px 9px; margin-bottom: 6px; page-break-inside: avoid; }
  .kv { display: flex; justify-content: space-between; gap: 10px; margin: 2px 0; font-size: 8pt; }
  .kv span { color: #596475; }
  .kv b { text-align: right; font-weight: 500; }
  .line { font-size: 8.5pt; font-weight: 500; margin-bottom: 3px; }
`;

export function buildCvHtml(cv: Cv): string {
  const main = cv.sections.filter((s) => s.column === 'main');
  const side = cv.sections.filter((s) => s.column === 'side');
  const creds =
    cv.credentials.length > 0
      ? `<div class="creds">${cv.credentials
          .map(([k, v]) => `<div><span>${escapeHtml(k)}</span><b>${escapeHtml(v)}</b></div>`)
          .join('')}</div>`
      : '';
  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/>
<title>${escapeHtml(cv.name)} - CV</title>
<style>${STYLE}</style></head>
<body><div class="doc">
  <header>
    <div>
      <span class="badge">${svg(STETHOSCOPE, 9)}Doctor CV</span>
      <h1>${escapeHtml(cv.name)}</h1>
      ${cv.titleLine ? `<div class="title">${escapeHtml(cv.titleLine)}</div>` : ''}
      ${cv.summary ? `<div class="summary">${lines(cv.summary)}</div>` : ''}
      <div class="contact">${cv.contactLines
        .map(([k, v]) => `<span class="ci ${k}">${svg(CONTACT_ICONS[k], 9)}${escapeHtml(v)}</span>`)
        .join('')}</div>
    </div>
    ${creds}
  </header>
  <div class="accent"></div>
  <div class="metrics">${cv.metrics
    .map(([k, v]) => `<div><small>${escapeHtml(k)}</small><b>${escapeHtml(v)}</b></div>`)
    .join('')}</div>
  <div class="cols">
    <div class="main">${main.map(section).join('')}</div>
    <div class="side">${side.map(section).join('')}</div>
  </div>
</div></body></html>`;
}
