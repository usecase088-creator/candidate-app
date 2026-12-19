// The offer letter: view it in the in-app PDF viewer (client review 2026-12-18: not in Chrome), or download it and
// hand it to the phone's share sheet (Phase 3). The website's "View Offer Letter" button opens the home page instead
// of the letter; the app opens the letter.
import type { Href } from 'expo-router';

import { openPdf } from '@/features/documents/openPdf';
import { sharePdf } from '@/features/documents/sharePdf';

export type OfferLetterResult = { ok: true } | { ok: false; reason: 'invalid-link' | 'failed' };

export const OFFER_LETTER_TITLE = 'Offer letter';

export async function openOfferLetter(url: string, push: (href: Href) => void): Promise<OfferLetterResult> {
  return openPdf(push, url, OFFER_LETTER_TITLE);
}

export async function shareOfferLetter(url: string): Promise<OfferLetterResult> {
  return sharePdf(url, { folder: 'offer-letter', dialogTitle: OFFER_LETTER_TITLE });
}
