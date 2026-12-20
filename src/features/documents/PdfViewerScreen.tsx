// In-app PDF viewer: offer letters and uploaded documents open here instead of Chrome (client review 2026-12-18).
// Params: `url` (https only) and `title` (native header). Header-right: download / share. A small glass pill at the
// bottom says "Page x of y" while the document has more than one page.
import { Stack, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Pdf from 'react-native-pdf';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ErrorState } from '@/components/ui/ErrorState';
import { GlassView } from '@/components/ui/GlassView';
import { Icon } from '@/components/ui/Icon';
import { Loader } from '@/components/ui/Loader';
import { PressableScale } from '@/components/ui/PressableScale';
import { Screen } from '@/components/ui/Screen';
import { AppText } from '@/components/ui/Text';
import { useToast } from '@/components/ui/Toast';
import { isOpenableLink } from '@/features/jobs/logic/deadline';
import { PUSHED_SCREEN_TITLES } from '@/features/navigation/pushedScreens';
import { colors, spacing } from '@/theme/tokens';

import { sharePdf } from './sharePdf';

const SHARE = { ios: 'square.and.arrow.up', android: 'share', web: 'share' } as const;
const CANNOT_OPEN = "This link can't be opened.";
const LOAD_FAILED = "Couldn't open this document.";
const CANNOT_DOWNLOAD = 'Could not download the document. Please try again.';

type Params = { url?: string | string[]; title?: string | string[] };
/** react-native-pdf draws its own "12.34%" while it downloads; the screen's Loader overlay replaces it. */
const renderNothing = () => <View />;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';

export function PdfViewerScreen() {
  const params = useLocalSearchParams<Params>();
  const url = first(params.url);
  const title = first(params.title) || PUSHED_SCREEN_TITLES['pdf-viewer'];
  const openable = isOpenableLink(url);
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(0);
  const [sharing, setSharing] = useState(false);
  // A second tap can land before the re-render that disables the button: the ref refuses it.
  const sharingRef = useRef(false);

  const retry = () => {
    setState('loading');
    setPage(1);
    setPages(0);
    setAttempt((n) => n + 1);
  };

  const share = async () => {
    if (sharingRef.current) return;
    sharingRef.current = true;
    setSharing(true);
    const result = await sharePdf(url, { folder: 'documents', dialogTitle: title });
    sharingRef.current = false;
    setSharing(false);
    if (!result.ok) {
      toast.show(result.reason === 'failed' ? CANNOT_DOWNLOAD : CANNOT_OPEN, { variant: 'error' });
    }
  };

  const headerRight = openable
    ? () => (
        <PressableScale
          testID="pdf.share"
          accessibilityLabel="Download or share document"
          accessibilityRole="button"
          accessibilityState={{ busy: sharing }}
          disabled={sharing}
          pressScale={0.9}
          hitSlop={8}
          onPress={() => void share()}
          style={styles.headerButton}
        >
          {sharing ? (
            <Loader testID="pdf.share.loader" size="sm" />
          ) : (
            <Icon name={SHARE} size={22} tintColor={colors.brand} />
          )}
        </PressableScale>
      )
    : undefined;

  return (
    <Screen testID="pdf.screen" padded={false} edges={['bottom']}>
      <Stack.Screen options={{ title, headerRight }} />
      {!openable ? (
        <ErrorState testID="pdf.invalid" message={CANNOT_OPEN} />
      ) : state === 'error' ? (
        <ErrorState testID="pdf" message={LOAD_FAILED} onRetry={retry} />
      ) : (
        <View testID="pdf.view" style={styles.fill}>
          <Pdf
            key={attempt}
            source={{ uri: url, cache: true }}
            trustAllCerts={false}
            style={styles.pdf}
            onLoadComplete={(count) => {
              setPages(count);
              setState('ready');
            }}
            onPageChanged={(current, count) => {
              setPage(current);
              setPages(count);
            }}
            onError={() => setState('error')}
            // Our own loader sits on top while it downloads; without this the library prints "12.34%".
            renderActivityIndicator={renderNothing}
          />
          {state === 'loading' && (
            <View testID="pdf.loading" style={[StyleSheet.absoluteFill, styles.centre]} pointerEvents="none">
              <Loader testID="pdf.loading.loader" />
            </View>
          )}
          {state === 'ready' && pages > 1 && (
            <View style={[styles.pillWrap, { bottom: spacing['4'] + insets.bottom }]} pointerEvents="none">
              <GlassView testID="pdf.pageGlass" style={styles.pill}>
                <AppText testID="pdf.page" variant="caption" color="mutedForeground">
                  {`Page ${page} of ${pages}`}
                </AppText>
              </GlassView>
            </View>
          )}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.background },
  pdf: { flex: 1, backgroundColor: colors.background },
  centre: { alignItems: 'center', justifyContent: 'center' },
  pillWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  pill: { paddingHorizontal: spacing['3'], paddingVertical: spacing['2'] },
  headerButton: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
