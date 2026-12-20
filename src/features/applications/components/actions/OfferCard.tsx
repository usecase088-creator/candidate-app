// Offer Letter Received and Joining Date (website: CandidateActionCard.tsx). The website's "View Offer Letter" opens the
// home page; the app opens the letter in its own PDF viewer (client review 2026-12-18: not Chrome), and can also
// download and share it. Reject is final, so it is held to confirm (client list 2026-12-18); screen readers and Reduce
// Motion keep the D26 dialog. Accept Offer turns into a progress bar while the answer is sent.
// D32: the panel wears the status tone (amber: the offer needs an answer; green once joining is confirmed), the letter
// as a document row with a share button, one full-width primary, Reject as red text.
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Application } from '@/api/schemas/applications';
import { Button } from '@/components/ui/Button';
import { HoldButton } from '@/components/ui/HoldButton';
import { Icon } from '@/components/ui/Icon';
import { Loader } from '@/components/ui/Loader';
import { PressableScale } from '@/components/ui/PressableScale';
import { AppText } from '@/components/ui/Text';
import { useToast } from '@/components/ui/Toast';
import { confirmAction } from '@/lib/confirm';
import { colors, radius, spacing } from '@/theme/tokens';

import { useRespond } from '../../hooks/useRespond';
import { formatIndianDate } from '../../logic/interview';
import { openOfferLetter, type OfferLetterResult, shareOfferLetter } from '../../offerLetter';
import { CardFrame } from './CardFrame';

const CANNOT_OPEN = "This link can't be opened.";
const CANNOT_DOWNLOAD = 'Could not download the offer letter. Please try again.';

const OFFER = { ios: 'envelope.open', android: 'mail', web: 'mail' } as const;
const PDF = { ios: 'doc.richtext', android: 'picture_as_pdf', web: 'picture_as_pdf' } as const;
const SHARE = { ios: 'square.and.arrow.up', android: 'share', web: 'share' } as const;
const CHEVRON = { ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' } as const;
const CELEBRATE = { ios: 'party.popper', android: 'celebration', web: 'celebration' } as const;

export function OfferCard({ application: a }: { application: Application }) {
  const respond = useRespond();
  const toast = useToast();
  const router = useRouter();
  const [working, setWorking] = useState<'view' | 'share'>();
  // R3 #9: a second tap can land before the re-render that disables the rows: the ref refuses it.
  const running = useRef(false);
  const busy = respond.isPending;
  const letter = a.offerLetterUrl;
  const letterBusy = working !== undefined;

  const run = async (kind: 'view' | 'share', action: (url: string) => Promise<OfferLetterResult>) => {
    if (!letter || running.current) return;
    running.current = true;
    setWorking(kind);
    const result = await action(letter);
    running.current = false;
    setWorking(undefined);
    if (!result.ok) {
      toast.show(kind === 'share' && result.reason === 'failed' ? CANNOT_DOWNLOAD : CANNOT_OPEN, {
        variant: 'error',
      });
    }
  };

  const accepting = respond.variables?.id === a.id && respond.variables.status === 'OfferAccepted';
  const askReject = () =>
    confirmAction({
      title: 'Reject this offer?',
      message: 'This cannot be undone. The hospital will be told you are not taking the job.',
      confirmLabel: 'Reject offer',
    });

  return (
    <CardFrame status={a.status} icon={OFFER} title="Offer Letter Received">
      <View style={styles.body}>
        <AppText>Congratulations! The hospital has sent you an offer letter.</AppText>
        {letter ? (
          <View style={styles.letterRow}>
            <PressableScale
              testID="action.offer.view"
              accessibilityLabel="View offer letter"
              accessibilityState={{ busy: working === 'view' }}
              disabled={letterBusy}
              pressScale={1}
              onPress={() => void run('view', (url) => openOfferLetter(url, router.push))}
              style={styles.letter}
            >
              <Icon name={PDF} size={22} tintColor={colors.amberText} />
              <View style={styles.letterText}>
                <AppText variant="label" numberOfLines={2}>
                  View Offer Letter
                </AppText>
                <AppText variant="caption" color="mutedForeground">
                  PDF
                </AppText>
              </View>
              {working === 'view' ? (
                <Loader testID="action.offer.view.loader" size="sm" color={colors.mutedForeground} />
              ) : (
                <Icon name={CHEVRON} size={20} tintColor={colors.mutedForeground} />
              )}
            </PressableScale>
            <PressableScale
              testID="action.offer.share"
              accessibilityLabel="Download or share offer letter"
              accessibilityState={{ busy: working === 'share' }}
              disabled={letterBusy}
              pressScale={1}
              onPress={() => void run('share', shareOfferLetter)}
              style={styles.share}
            >
              {working === 'share' ? (
                <Loader testID="action.offer.share.loader" size="sm" />
              ) : (
                <Icon name={SHARE} size={22} tintColor={colors.brand} />
              )}
            </PressableScale>
          </View>
        ) : null}
        <View style={styles.actions}>
          <Button
            testID="action.offer.accept"
            label="Accept Offer"
            accessibilityLabel="Accept offer"
            size="md"
            haptic="medium"
            disabled={busy}
            progress={accepting && respond.isPending ? 'indeterminate' : undefined}
            success={accepting && respond.isSuccess}
            onPress={() => respond.mutate({ id: a.id, status: 'OfferAccepted' })}
          />
          <HoldButton
            testID="action.offer.reject"
            label="Reject Offer"
            hint="Hold to reject"
            accessibilityLabel="Reject offer"
            size="md"
            fullWidth
            disabled={busy}
            confirmDialog={askReject}
            onConfirm={() => respond.mutate({ id: a.id, status: 'OfferRejected' })}
          />
        </View>
      </View>
    </CardFrame>
  );
}

export function JoiningCard({ application: a }: { application: Application }) {
  return (
    <CardFrame status={a.status} icon={CELEBRATE} title="Joining Date">
      <View style={styles.body}>
        <AppText testID="action.joining.text">
          {'Your joining date is '}
          <AppText weight="bold" tabular>
            {formatIndianDate(a.joiningDate)}
          </AppText>
          {'.'}
        </AppText>
        {a.joiningNote ? (
          <AppText variant="secondary" color="mutedForeground">
            {a.joiningNote}
          </AppText>
        ) : null}
      </View>
    </CardFrame>
  );
}

const styles = StyleSheet.create({
  body: { gap: spacing['3'] },
  letterRow: { flexDirection: 'row', alignItems: 'stretch', gap: spacing['2'] },
  letter: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing['3'],
    minHeight: 56,
    paddingHorizontal: spacing['3'],
    paddingVertical: spacing['2'],
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
  },
  letterText: { flex: 1, gap: spacing['0.5'] },
  share: {
    width: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
  },
  actions: { gap: spacing['2'] },
});
