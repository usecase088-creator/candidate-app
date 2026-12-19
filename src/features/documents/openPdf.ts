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
