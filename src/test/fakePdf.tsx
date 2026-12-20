/**
 * Stand-in for react-native-pdf in Jest (the real module needs its native view). Mounted through
 * jest.setup.ts: `jest.mock('react-native-pdf', () => jest.requireActual('@/test/fakePdf').fakePdfModule)`.
 * Loads 3 pages on mount unless `fakePdf.failNext` is set; `fakePdf.changePage(n)` reports a page change.
 */
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

type Props = {
  source?: { uri?: string };
  onLoadComplete?: (pages: number, path: string, size: { width: number; height: number }) => void;
  onPageChanged?: (page: number, pages: number) => void;
  onError?: (error: Error) => void;
  renderActivityIndicator?: (progress: number) => React.ReactElement;
};

let pageListener: ((page: number) => void) | undefined;

export const fakePdf = {
  /** The next mount reports an error instead of loading. */
  failNext: false,
  /** The next mount stays downloading (draws renderActivityIndicator like the real view, which defaults to "x.xx%"). */
  hold: false,
  pages: 3,
  mounts: [] as string[],
  reset() {
    fakePdf.failNext = false;
    fakePdf.hold = false;
    fakePdf.pages = 3;
    fakePdf.mounts = [];
    pageListener = undefined;
  },
  changePage(page: number) {
    pageListener?.(page);
  },
};

function FakePdf({ source, onLoadComplete, onPageChanged, onError, renderActivityIndicator }: Props) {
  const [held] = useState(fakePdf.hold);
  useEffect(() => {
    if (held) {
      fakePdf.hold = false;
      fakePdf.mounts.push(source?.uri ?? '');
      return;
    }
    fakePdf.mounts.push(source?.uri ?? '');
    pageListener = (page) => onPageChanged?.(page, fakePdf.pages);
    if (fakePdf.failNext) {
      fakePdf.failNext = false;
      onError?.(new Error('load failed'));
    } else {
      onLoadComplete?.(fakePdf.pages, '/cache/doc.pdf', { width: 595, height: 842 });
    }
    // Mount-only, like the native view's first load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (held) return <View testID="pdf.native">{renderActivityIndicator ? renderActivityIndicator(0.12) : <Text>12.00%</Text>}</View>;
  return <View testID="pdf.native" />;
}

export const fakePdfModule = { __esModule: true, default: FakePdf };
