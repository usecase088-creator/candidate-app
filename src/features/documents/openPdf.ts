// Documents (offer letters, uploaded CVs) open in the in-app PDF viewer, not in Chrome (client review 2026-12-18).
import type { Href } from 'expo-router';

import { isOpenableLink } from '@/features/jobs/logic/deadline';

export type OpenPdfResult = { ok: true } | { ok: false; reason: 'invalid-link' };

/** Pushes the viewer. Links come from the database: only web links are opened. */
export function openPdf(push: (href: Href) => void, url: string, title: string): OpenPdfResult {
  if (!isOpenableLink(url)) return { ok: false, reason: 'invalid-link' };
  push({ pathname: '/pdf-viewer', params: { url, title } });
  return { ok: true };
}

/**
 * Which uploaded files the viewer can show: the stored type when the server has one, else a link ending in .pdf.
 * Photos and Word files keep opening in the in-app browser.
 */
export function isPdfDocument(doc: { url: string; mime?: string | null }): boolean {
  if (doc.mime) return doc.mime.toLowerCase() === 'application/pdf';
  try {
    return new URL(doc.url).pathname.toLowerCase().endsWith('.pdf');
  } catch {
    return false;
  }
}
