// The in-app PDF viewer (client 2026-12-18: offer letters open inside the app, not in Chrome).
import { useFonts } from 'expo-font';
import { File } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { act, fireEvent, screen, waitFor, within } from 'expo-router/testing-library';

import { fakePdf } from '@/test/fakePdf';
import { installJobsBackend } from '@/test/msw/jobs';
import { resetAppState, startSignedIn } from '@/test/startSignedIn';

jest.mock('expo-font', () => ({ ...jest.requireActual('expo-font'), useFonts: jest.fn() }));
jest.mock('expo-splash-screen', () => ({
  hideAsync: jest.fn(() => Promise.resolve()),
  preventAutoHideAsync: jest.fn(() => Promise.resolve()),
}));
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(), shareAsync: jest.fn() }));
jest.mock('expo-file-system', () => ({
  File: { downloadFileAsync: jest.fn() },
  Directory: class {
    exists = false;
    delete() {}
    create() {}
  },
  Paths: { cache: 'file:///cache/' },
}));

const URL = 'https://res.example/offers/letter.pdf';

/** The native header is not drawn in Jest; its config node carries the title the header will show. */
function headerTitle(): unknown {
  const titles: unknown[] = [];
  type Node = { type?: string; props?: { title?: unknown }; children?: unknown[] | null };
  const walk = (n: unknown) => {
    if (!n || typeof n !== 'object') return;
    if (Array.isArray(n)) return n.forEach(walk);
    const node = n as Node;
    if (node.type === 'RNSScreenStackHeaderConfig') titles.push(node.props?.title);
    node.children?.forEach(walk);
  };
  walk(screen.toJSON());
  return titles.at(-1);
}
/** The share button in the drawn StackHeader (the hidden native header config carries a copy in Jest's tree). */
const shareButton = () => within(screen.getByTestId('stack.header')).getByTestId('pdf.share');
const open = (url = URL, title = 'Offer letter') =>
  startSignedIn(
    `/pdf-viewer?url=${encodeURIComponent(url)}&title=${encodeURIComponent(title)}`,
    'pdf.screen',
  );

beforeEach(() => {
  resetAppState();
  // The viewer is pushed over the tabs: Home mounts underneath and asks for jobs.
  installJobsBackend();
  fakePdf.reset();
  jest.mocked(useFonts).mockReturnValue([true, null]);
  jest.mocked(Sharing.isAvailableAsync).mockResolvedValue(true);
  jest.mocked(Sharing.shareAsync).mockResolvedValue(undefined);
  jest
    .mocked(File.downloadFileAsync)
    .mockResolvedValue({ uri: 'file:///cache/letter.pdf', delete: jest.fn() } as never);
});

describe('PDF viewer', () => {
  it('shows the document with its title and a page pill once loaded', async () => {
    await open();
    expect(await screen.findByTestId('pdf.view')).toBeOnTheScreen();
    expect(fakePdf.mounts).toEqual([URL]);
    expect(headerTitle()).toBe('Offer letter');
    expect(await screen.findByTestId('pdf.page')).toHaveTextContent('Page 1 of 3');
    await act(async () => fakePdf.changePage(2));
    expect(await screen.findByText('Page 2 of 3')).toBeOnTheScreen();
  });

  it('a single page shows no page pill', async () => {
    fakePdf.pages = 1;
    await open();
    await screen.findByTestId('pdf.view');
    await waitFor(() => expect(screen.queryByTestId('pdf.loading')).not.toBeOnTheScreen());
    expect(screen.queryByTestId('pdf.page')).not.toBeOnTheScreen();
  });

  it('a document that fails to load says so, and Try Again loads it afresh', async () => {
    fakePdf.failNext = true;
    await open();
    expect(await screen.findByText("Couldn't open this document.")).toBeOnTheScreen();
    expect(screen.queryByTestId('pdf.page')).not.toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('pdf.retry'));
    expect(await screen.findByTestId('pdf.page')).toHaveTextContent('Page 1 of 3');
    expect(fakePdf.mounts).toHaveLength(2);
  });

  it('the share button downloads the PDF and hands it to the share sheet', async () => {
    await open();
    await screen.findByTestId('pdf.view');
    await fireEvent.press(shareButton());
    await waitFor(() =>
      expect(Sharing.shareAsync).toHaveBeenCalledWith('file:///cache/letter.pdf', expect.anything()),
    );
    expect(File.downloadFileAsync).toHaveBeenCalledWith(URL, expect.anything());
  });

  // Client point 6 (premium loader): the app's dot loader while the document and the share download load; never the
  // system spinner, nor the library's own "12.34%" text.
  it('while the document loads it shows the brand loader, not a spinner or a percentage', async () => {
    fakePdf.hold = true;
    await open();
    expect(await screen.findByTestId('pdf.loading.loader')).toBeOnTheScreen();
    expect(screen.queryByText(/%/)).not.toBeOnTheScreen();
  });

  it('while the share download runs, the share button shows the brand loader', async () => {
    let finish: () => void = () => {};
    jest.mocked(File.downloadFileAsync).mockImplementationOnce(
      () => new Promise((resolve) => (finish = () => resolve({ uri: 'file:///cache/letter.pdf', delete: jest.fn() } as never))),
    );
    await open();
    await screen.findByTestId('pdf.view');
    await fireEvent.press(shareButton());
    expect(within(screen.getByTestId('stack.header')).getByTestId('pdf.share.loader')).toBeOnTheScreen();
    await act(async () => finish());
  });

  it('a failed download is reported', async () => {
    jest.mocked(File.downloadFileAsync).mockRejectedValueOnce(new Error('404'));
    await open();
    await screen.findByTestId('pdf.view');
    await fireEvent.press(shareButton());
    expect(await screen.findByText('Could not download the document. Please try again.')).toBeOnTheScreen();
  });

  it('a link that is not a web link is never loaded', async () => {
    await open('file:///etc/passwd', 'Doc');
    expect(await screen.findByText("This link can't be opened.")).toBeOnTheScreen();
    expect(screen.queryByTestId('pdf.view')).not.toBeOnTheScreen();
    expect(screen.queryByTestId('pdf.share')).not.toBeOnTheScreen();
    expect(fakePdf.mounts).toEqual([]);
  });

  it('without a title the header says Document', async () => {
    await startSignedIn(`/pdf-viewer?url=${encodeURIComponent(URL)}`, 'pdf.screen');
    await screen.findByTestId('pdf.view');
    expect(headerTitle()).toBe('Document');
  });
});
