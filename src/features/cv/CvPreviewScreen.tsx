// Website routes/cv-preview.tsx: the generated CV, "Download PDF" (here "Share / save CV", D36 #25), "Edit CV",
// and the two special cases (no CV yet, an
// uploaded CV document only). Client review 2026-12-18 ("a professional, recruiter-ready resume instead of a webpage"):
// the actions in one row on top, then ONE plain paper sheet that reads like a printed resume, drawn from the same data
// as the PDF: a masthead (name, title, contact, registration, figures) over a brand rule, then small uppercase brand
// section titles with a hairline rule and entries with the dates on the right. No gradient, glass, tiles, chips or icons.
import type { AndroidSymbol } from 'expo-symbols';
import { useRouter } from 'expo-router';
import { type ReactNode, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import type { SFSymbol } from 'sf-symbols-typescript';

import { Button } from '@/components/ui/Button';
import { ErrorState } from '@/components/ui/ErrorState';
import { Icon } from '@/components/ui/Icon';
import { RefreshStrip, useBrandRefresh } from '@/components/ui/RefreshStrip';
import { Screen } from '@/components/ui/Screen';
import { Skeleton } from '@/components/ui/Skeleton';
import { AppText } from '@/components/ui/Text';
import { useAnnounce } from '@/components/ui/useAnnounce';
import { queryView } from '@/features/jobs/hooks/queryView';
import { openPdf } from '@/features/documents/openPdf';
import { useCandidateMe } from '@/features/profile/hooks/useCandidateMe';
import { colors, radius, shadows, spacing } from '@/theme/tokens';

import { buildCv, type Cv, type CvItem, type CvSection } from './cvModel';
import { shareCvPdf } from './cvPdf';

type IconName = { ios: SFSymbol; android: AndroidSymbol; web: AndroidSymbol };
const icon = (ios: SFSymbol, android: AndroidSymbol): IconName => ({ ios, android, web: android });

const ICONS = {
  pdf: icon('square.and.arrow.up', 'share'),
  document: icon('doc.text', 'description'),
  edit: icon('pencil', 'edit'),
  email: icon('envelope', 'mail'),
  phone: icon('phone', 'call'),
  location: icon('mappin', 'location_on'),
  linkedin: icon('link', 'link'),
};

/** Below this width the dates of an entry go under its title (320-pt phones). */
const NARROW_WIDTH = 360;
/** Resume type scale (client review 2026-12-18). */
const TYPE = {
  name: { fontSize: 24, lineHeight: 30, letterSpacing: -0.48 },
  title: { fontSize: 13, lineHeight: 18 },
  meta: { fontSize: 12, lineHeight: 17 },
  sectionTitle: { fontSize: 11, lineHeight: 14, letterSpacing: 1.2, textTransform: 'uppercase' as const },
  entryTitle: { fontSize: 13, lineHeight: 18 },
  body: { fontSize: 13, lineHeight: 19 },
};

export function CvPreviewScreen() {
  const router = useRouter();
  // Stack the two secondaries at large text, or when the row is too narrow for both labels side by side
  // ("Attached Document" + "Edit CV" need about 310 pt at font scale 1).
  const { width: windowWidth, fontScale } = useWindowDimensions();
  const stackActions = fontScale > 1.3 || (windowWidth - spacing['4'] * 2) / fontScale < SECONDARY_ROW_MIN;
  const query = useCandidateMe();
  const view = queryView(query);
  // Client review 2026-12-21 (reload animation): pull to refresh on every screen with server data.
  const { refreshControl, pulled } = useBrandRefresh(query.isRefetching, () => void query.refetch());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  useAnnounce(error);
  const me = query.data;
  const profile = (me?.profile ?? null) as Record<string, unknown> | null;
  const build = () => router.push('/profile-builder');
  const openDocument = () => {
    // Client review 2026-12-18: documents open in the in-app PDF viewer, not Chrome.
    if (me?.cvUrl) openPdf(router.push, me.cvUrl, 'My CV document');
  };

  async function download() {
    if (!profile || busy) return;
    setError(undefined);
    setBusy(true);
    const result = await shareCvPdf(profile);
    setBusy(false);
    if (!result.ok) {
      setError(
        result.reason === 'unavailable'
          ? 'Sharing is not available on this phone.'
          : 'Could not make the PDF. Please try again.',
      );
    }
  }

  const uploadedOnly = (
    <Centered
      title="You've uploaded a CV"
      note={`Your CV document ${me?.uploadedCvName ?? ''} has been uploaded and will be sent with your applications.`}
    >
      {me?.cvUrl ? <Button testID="cv.document" label="Download Document" onPress={openDocument} /> : null}
      <Button testID="cv.build" label="Switch to Form CV" variant="outline" onPress={build} />
    </Centered>
  );

  let body;
  if (view === 'loading') {
    body = (
      <View testID="cv.loading" accessible accessibilityLabel="Loading" style={styles.padded}>
        <Skeleton width="100%" height={44} radius={radius.md} />
        <Skeleton width="100%" height={260} radius={radius.card} />
        <Skeleton width="100%" height={180} radius={radius.card} />
      </View>
    );
  } else if (view === 'error' || view === 'offline') {
    body = (
      <ErrorState
        testID="cv.loadError"
        message={view === 'offline' ? "You're offline." : 'We could not load your CV.'}
        onRetry={() => void query.refetch()}
        retrying={query.isFetching}
      />
    );
  } else if (!profile) {
    body =
      me?.cvSource === 'upload' && me.uploadedCvName ? (
        uploadedOnly
      ) : (
        <Centered
          title="No CV yet"
          note="Your ApronHanger CV is generated from the form. Fill it once and it'll be ready for every Quick Apply."
        >
          <Button testID="cv.build" label="Build my CV" onPress={build} />
        </Centered>
      );
  } else if (
    me?.cvSource === 'upload' &&
    isEmptyList(profile.experience) &&
    isEmptyList(profile.qualifications)
  ) {
    // Website: an uploaded CV with no experience and no education is shown as the uploaded document.
    body = uploadedOnly;
  } else {
    const cv = buildCv(profile);
    body = (
      <>
        {/* Client review D35 (s70): a full-width primary, then the two secondaries at equal width (stacked at large text). */}
        <View testID="cv.actions" style={styles.actions}>
          <Button
            testID="cv.pdf"
            label="Share / save CV"
            icon={ICONS.pdf}
            size="md"
            loading={busy}
            accessibilityLabel={busy ? 'Preparing…' : 'Share / save CV'}
            onPress={() => void download()}
          />
          <View
            testID="cv.actions.secondary"
            style={[styles.secondary, stackActions && styles.secondaryStacked]}
          >
            {me?.cvUrl ? (
              <View testID="cv.document.slot" style={styles.slot}>
                <Button
                  testID="cv.document"
                  label="Attached Document"
                  icon={ICONS.document}
                  variant="outline"
                  size="md"
                  onPress={openDocument}
                />
              </View>
            ) : null}
            <View testID="cv.edit.slot" style={styles.slot}>
              <Button
                testID="cv.edit"
                label="Edit CV"
                icon={ICONS.edit}
                variant="outline"
                size="md"
                onPress={build}
              />
            </View>
          </View>
        </View>
        {error ? (
          <AppText
            testID="cv.error"
            variant="secondary"
            color="errorText"
            accessibilityLiveRegion="polite"
            style={styles.error}
          >
            {error}
          </AppText>
        ) : null}
        <CvSheet cv={cv} />
      </>
    );
  }

  return (
    <Screen testID="cv.screen" scroll padded={false} refreshControl={refreshControl}>
      <RefreshStrip testID="cv.refreshStrip" visible={query.isRefetching && !pulled} />
      {body}
      <View style={styles.bottom} />
    </Screen>
  );
}

/** The CV itself: one plain paper sheet. */
function CvSheet({ cv }: { cv: Cv }) {
  return (
    <View testID="cv.sheet" style={styles.sheet}>
      <View testID="cv.masthead" style={styles.masthead}>
        <AppText testID="cv.name" weight="bold" color="primary" maxFontSizeMultiplier={1.4} style={TYPE.name}>
          {cv.name}
        </AppText>
        {cv.titleLine ? (
          <AppText testID="cv.titleLine" weight="medium" color="mutedForeground" style={TYPE.title}>
            {cv.titleLine}
          </AppText>
        ) : null}
        {cv.contactLines.length > 0 ? (
          <View testID="cv.contact" style={styles.contact}>
            {cv.contactLines.map(([kind, value]) => (
              <View key={kind} testID={`cv.contact.${kind}`} style={styles.contactRow}>
                <Icon
                  testID={`cv.contact.${kind}.icon`}
                  name={ICONS[kind]}
                  size={13}
                  tintColor={colors.mutedForeground}
                />
                <AppText
                  testID={`cv.contact.${kind}.text`}
                  color="mutedForeground"
                  numberOfLines={1}
                  tabular={kind === 'phone'}
                  style={[TYPE.meta, styles.shrink]}
                >
                  {value}
                </AppText>
              </View>
            ))}
          </View>
        ) : null}
        {cv.figures.length > 0 ? (
          <AppText testID="cv.figures" color="mutedForeground" tabular style={TYPE.meta}>
            {cv.figures.join(' · ')}
          </AppText>
        ) : null}
      </View>
      <View testID="cv.masthead.rule" style={styles.mastheadRule} />
      {cv.summary ? (
        <SectionFrame id="cv.section.summary" title="Professional Summary">
          <AppText testID="cv.summary" style={TYPE.body}>
            {cv.summary}
          </AppText>
        </SectionFrame>
      ) : null}
      {cv.sections.map((s) => (
        <Section key={s.kind} section={s} />
      ))}
    </View>
  );
}

function SectionFrame({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <View testID={id} style={styles.section}>
      <View style={styles.sectionHead}>
        <AppText
          testID={`${id}.title`}
          weight="semibold"
          color="brandText"
          accessibilityRole="header"
          maxFontSizeMultiplier={1.3}
          style={TYPE.sectionTitle}
        >
          {title}
        </AppText>
        <View testID={`${id}.rule`} style={styles.rule} />
      </View>
      {children}
    </View>
  );
}

function Section({ section: s }: { section: CvSection }) {
  const id = `cv.section.${s.kind}`;
  return (
    <SectionFrame id={id} title={s.title}>
      {s.stats && s.stats.length > 0 ? (
        <AppText testID={`cv.stats.${s.kind}`} color="mutedForeground" tabular style={TYPE.meta}>
          {s.stats.map(([k, v]) => `${k} ${v}`).join(' · ')}
        </AppText>
      ) : null}
      <SectionBody section={s} />
      {s.notes && s.notes.length > 0 ? (
        <AppText color="mutedForeground" style={TYPE.meta}>
          {s.notes.join(' · ')}
        </AppText>
      ) : null}
    </SectionFrame>
  );
}

function SectionBody({ section: s }: { section: CvSection }) {
  const key = (i: number) => `cv.entry.${s.kind}.${i}`;
  switch (s.kind) {
    case 'procedures':
      return (
        <View style={styles.procedures}>
          {s.items.map((item, i) => (
            <AppText key={key(i)} testID={key(i)} tabular style={[TYPE.meta, styles.procedure]}>
              {item.tag ? `${item.heading} — ${item.tag}` : item.heading}
            </AppText>
          ))}
        </View>
      );
    case 'registration':
      return (
        <View style={styles.list}>
          {s.items.map((item, i) => (
            <View key={key(i)} testID={key(i)} style={styles.kv}>
              <AppText color="mutedForeground" style={[TYPE.meta, styles.kvLabel]}>
                {item.heading}
              </AppText>
              <AppText weight="medium" style={[TYPE.meta, styles.shrink]}>
                {item.tag}
              </AppText>
            </View>
          ))}
        </View>
      );
    case 'skills':
      return (
        <View style={styles.list}>
          {s.items.map((item, i) => (
            <View key={key(i)} testID={key(i)} style={styles.kv}>
              <AppText color="mutedForeground" style={[TYPE.meta, styles.kvLabel]}>
                {item.heading}
              </AppText>
              <AppText style={[TYPE.body, styles.shrink]}>{(item.chips ?? []).join(', ')}</AppText>
            </View>
          ))}
        </View>
      );
    case 'systems':
    case 'languages':
      return (
        <>
          {s.items.map((item, i) => (
            <AppText key={key(i)} testID={`cv.text.${s.kind}`} style={TYPE.body}>
              {(item.chips ?? []).join(', ')}
            </AppText>
          ))}
        </>
      );
    case 'availability':
      return (
        <View style={styles.list}>
          {s.items.map((item, i) => (
            <AppText key={key(i)} testID={key(i)} style={TYPE.body}>
              {item.heading || `Preferred: ${(item.chips ?? []).join(', ')}`}
            </AppText>
          ))}
        </View>
      );
    default:
      return (
        <View style={styles.entries}>
          {s.items.map((item, i) => (
            <Entry key={key(i)} testID={key(i)} item={item} reference={s.kind === 'publications'} />
          ))}
        </View>
      );
  }
}

/** A resume entry: title with the dates on the right, organisation line, details, description, key procedures. */
function Entry({ testID, item, reference }: { testID: string; item: CvItem; reference: boolean }) {
  const { width, fontScale } = useWindowDimensions();
  // A narrow phone or a large font: the dates go under the title instead of squeezing it.
  const stacked = width < NARROW_WIDTH || fontScale > 1.3;
  const details = item.chips && item.chips.length > 0 ? item.chips.join(' · ') : '';
  return (
    <View testID={testID} style={styles.entry}>
      <View style={[styles.entryHead, stacked && styles.entryHeadStacked]}>
        <AppText weight="semibold" style={[TYPE.entryTitle, stacked ? undefined : styles.flex]}>
          {item.heading}
        </AppText>
        {item.tag ? (
          <AppText
            testID={`${testID}.dates`}
            weight="medium"
            color="mutedForeground"
            tabular
            align={stacked ? 'left' : 'right'}
            style={[TYPE.meta, stacked ? undefined : styles.entryTag]}
          >
            {item.tag}
          </AppText>
        ) : null}
      </View>
      {item.sub ? (
        <AppText testID={`${testID}.sub`} color="mutedForeground" style={TYPE.meta}>
          {item.sub}
        </AppText>
      ) : null}
      {details ? (
        <AppText testID={`${testID}.details`} color="mutedForeground" style={TYPE.meta}>
          {details}
        </AppText>
      ) : null}
      {item.body ? (
        <AppText
          testID={`${testID}.body`}
          color={reference ? 'mutedForeground' : 'foreground'}
          style={[reference ? TYPE.meta : TYPE.body, styles.entryBody]}
        >
          {item.body}
        </AppText>
      ) : null}
      {item.keyChips && item.keyChips.length > 0 ? (
        <AppText testID={`${testID}.key`} color="mutedForeground" style={TYPE.meta}>
          {`Key procedures: ${item.keyChips.join(', ')}`}
        </AppText>
      ) : null}
    </View>
  );
}

function Centered({ title, note, children }: { title: string; note: string; children: ReactNode }) {
  return (
    <View style={styles.centered}>
      <View style={styles.emptyIcon}>
        <Icon name={ICONS.document} size={24} tintColor={colors.brand} />
      </View>
      <AppText variant="title" accessibilityRole="header" align="center">
        {title}
      </AppText>
      <AppText variant="body" color="mutedForeground" align="center">
        {note}
      </AppText>
      <View style={styles.ctas}>{children}</View>
    </View>
  );
}

/** Width both secondary labels need side by side at font scale 1 (pt). */
const SECONDARY_ROW_MIN = 310;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  padded: { padding: spacing['4'], gap: spacing['3'] },
  centered: {
    alignItems: 'center',
    gap: spacing['3'],
    paddingHorizontal: spacing['6'],
    paddingTop: spacing['12'],
  },
  emptyIcon: {
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.card,
    backgroundColor: colors.brandSoft,
  },
  ctas: { alignSelf: 'stretch', gap: spacing['2'], paddingTop: spacing['3'] },
  actions: { gap: spacing['2'], paddingHorizontal: spacing['4'], paddingTop: spacing['4'] },
  secondary: { flexDirection: 'row', gap: spacing['2'] },
  secondaryStacked: { flexDirection: 'column' },
  // Grow from the label's own width (not 50/50): the long website label "Attached Document" fits at 360 pt.
  slot: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto' },
  contact: { gap: 2, paddingTop: 2 },
  contactRow: { flexDirection: 'row', alignItems: 'center', gap: spacing['1'] + spacing['0.5'] },
  error: { paddingHorizontal: spacing['4'], paddingTop: spacing['2'] },
  sheet: {
    marginTop: spacing['4'],
    marginHorizontal: spacing['4'],
    padding: 20,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    boxShadow: shadows.card,
  },
  masthead: { gap: spacing['1'] },
  mastheadRule: { height: 1.5, backgroundColor: colors.brand, marginTop: spacing['3'] },
  section: { gap: spacing['2'], marginTop: spacing['4'] },
  sectionHead: { gap: spacing['1'] },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  list: { gap: spacing['1'] },
  entries: { gap: spacing['3'] },
  entry: { gap: 2 },
  entryHead: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing['3'] },
  entryHeadStacked: { flexDirection: 'column', gap: 2 },
  entryTag: { flexShrink: 0, maxWidth: '45%', paddingTop: 1 },
  entryBody: { paddingTop: spacing['1'] },
  procedures: { flexDirection: 'row', flexWrap: 'wrap', rowGap: spacing['1'] },
  procedure: { width: '50%', paddingRight: spacing['2'] },
  kv: { flexDirection: 'row', gap: spacing['3'] },
  kvLabel: { width: 96 },
  bottom: { height: spacing['8'] },
});

/** Website: `!c.experience?.length` — missing or empty. */
function isEmptyList(v: unknown): boolean {
  return !Array.isArray(v) || v.length === 0;
}
