// Download a PDF into its own cache folder and hand it to the phone's share sheet (offer letters, documents).
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as WebBrowser from 'expo-web-browser';

import { isOpenableLink } from '@/features/jobs/logic/deadline';

export type SharePdfResult = { ok: true } | { ok: false; reason: 'invalid-link' | 'failed' };

export type SharePdfOptions = {
  /** Cache folder name; emptied before each download (personal documents). */
  folder: string;
  dialogTitle: string;
};

/**
 * The folder is emptied before each download; the copy is NOT deleted when the share sheet returns: on Android that
 * happens as soon as an app is chosen, and that app reads the file after (deleting it gave an empty PDF). The system
 * clears the cache folder too. A phone that cannot share falls back to the system browser.
 */
export async function sharePdf(url: string, { folder, dialogTitle }: SharePdfOptions): Promise<SharePdfResult> {
  if (!isOpenableLink(url)) return { ok: false, reason: 'invalid-link' };
  try {
    if (!(await Sharing.isAvailableAsync())) return openInBrowser(url);
  } catch {
    return openInBrowser(url);
  }
  let file: File | undefined;
  try {
    const dir = new Directory(Paths.cache, folder);
    if (dir.exists) dir.delete();
    dir.create();
    file = await File.downloadFileAsync(url, dir);
    await Sharing.shareAsync(file.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle });
    return { ok: true };
  } catch {
    try {
      file?.delete();
    } catch {
      // The system clears the cache folder anyway.
    }
    return { ok: false, reason: 'failed' };
  }
}

async function openInBrowser(url: string): Promise<SharePdfResult> {
  try {
    await WebBrowser.openBrowserAsync(url);
    return { ok: true };
  } catch {
    return { ok: false, reason: 'failed' };
  }
}
