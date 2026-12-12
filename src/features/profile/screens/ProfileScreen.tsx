import { useRouter } from 'expo-router';
import { type ReactNode } from 'react';
import { type SymbolViewProps } from 'expo-symbols';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { AppFooter } from '@/components/ui/AppFooter';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ErrorState } from '@/components/ui/ErrorState';
import { Icon } from '@/components/ui/Icon';
import { ListGroup } from '@/components/ui/ListGroup';
import { ListRow } from '@/components/ui/ListRow';
import { Pill } from '@/components/ui/Pill';
import { PressableScale } from '@/components/ui/PressableScale';
import { Screen } from '@/components/ui/Screen';
import { Skeleton } from '@/components/ui/Skeleton';
import { AppText } from '@/components/ui/Text';
import { queryView } from '@/features/jobs/hooks/queryView';
import { useSession } from '@/features/auth/sessionStore';
import { colors, radius, shadows, spacing } from '@/theme/tokens';

import { type ProfileJson } from '../builder/model';
import { AvatarSection } from '../components/AvatarSection';
import { CompletenessRing } from '../components/CompletenessRing';
import { ProfileSections, ProfileStats } from '../components/ProfileSections';
import { profileChecklist } from '../logic/profileChecklist';
import { profileView, SECTION_STEP, type SectionKey } from '../logic/profileView';
import { useCandidateMe } from '../hooks/useCandidateMe';

const ICONS = {
  edit: { ios: 'pencil', android: 'edit', web: 'edit' },
  cv: { ios: 'doc.text', android: 'description', web: 'description' },
  download: { ios: 'arrow.down.to.line', android: 'download', web: 'download' },
  location: { ios: 'mappin', android: 'location_on', web: 'location_on' },
  mail: { ios: 'envelope', android: 'mail', web: 'mail' },
  phone: { ios: 'phone', android: 'call', web: 'call' },
  settings: { ios: 'gearshape', android: 'settings', web: 'settings' },
  signOut: { ios: 'rectangle.portrait.and.arrow.right', android: 'logout', web: 'logout' },
  done: { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' },
  todo: { ios: 'circle', android: 'radio_button_unchecked', web: 'radio_button_unchecked' },
  verified: { ios: 'checkmark.shield', android: 'verified_user', web: 'verified_user' },
} as const;
const ICON_SIZE = 24;
/** Website ProfileStrengthCard (.ph-check): 12-pt items with 13-pt icons, 4 px apart (client review 2026-12-12). */
const CHECK_ICON = 14;
const CHECK_ROW = 28;
/** A 28-pt row padded to the 44-pt touch target. */
const CHECK_SLOP = { top: 8, bottom: 8 };
/** Separator inset on rows with a 24-pt leading icon: padding 16 + icon 24 + gap 12. */
const ROW_INSET = spacing['4'] + ICON_SIZE + spacing['3'];

/**
 * Profile tab (D32): hero (avatar, name, headline, the website's verified badge, location, email, phone), the website
 * stats strip, the website strength card (completeness ring, "x of y complete", the eight-item checklist whose
 * open items open the builder at their step, and "Complete profile" under 100%), the website profile sections
 * (About ... Languages, each with Edit), then two grouped lists: Profile (Edit profile, My CV) and Account (Settings,
 * Sign out). With no profile yet the website empty state replaces the strength card and the sections. The lists stay
 * on screen while the profile loads or fails, so Sign out is always one tap away.
 */
export function ProfileScreen() {
  // Above 1.3x font the two header buttons are too narrow side by side (round 4, same limit as the stat tiles).
  const stackActions = useWindowDimensions().fontScale > 1.3;
  const router = useRouter();
  const signOut = useSession((s) => s.signOut);
  const query = useCandidateMe();
  const view = queryView(query);
  const me = query.data;
  const profile = (me?.profile ?? null) as ProfileJson | null;
  const name = String(profile?.name ?? me?.name ?? '');
  // A headline saved on the server keeps plain " · "; a no-break space before the dot stops a wrapped line from
  // starting with "·" at large text (client review round 5).
  const headline = typeof profile?.headline === 'string' ? profile.headline.replace(/ ·/g, '\u00a0·') : '';
  const completeness = Math.round(Number(profile?.completeness ?? 0));
  const checklist = profile ? profileChecklist(profile) : [];
  const doneCount = checklist.filter((item) => item.done).length;
  const openBuilder = () => router.push('/profile-builder');
  const openCv = () => router.push('/cv-preview');
  const openStep = (step: number) =>
    router.push({ pathname: '/profile-builder', params: { step: String(step) } });
  const editSection = (key: SectionKey) => openStep(SECTION_STEP[key]);
  // M4: no profile yet (website "Your CV hasn't been built yet"): the one filled CTA lives in the empty card.
  const heroCta = view === 'ready' && !profile;
  const details = me && profile ? profileView(me) : null;

  return (
    <Screen testID="profile.screen" edges={[]} scroll padded={false}>
      {view === 'loading' && (
        <Card testID="profile.loading" style={styles.hero}>
          <View accessible accessibilityLabel="Loading" style={styles.loadingRow}>
            <Skeleton width={72} height={72} radius={radius.full} />
            <View style={styles.loadingLines}>
              <Skeleton width="70%" height={22} />
              <Skeleton width="90%" height={13} />
            </View>
          </View>
          <Skeleton width="60%" height={13} />
        </Card>
      )}
      {(view === 'error' || view === 'offline') && (
        <ErrorState
          testID="profile.error"
          message={view === 'offline' ? "You're offline." : 'We could not load your profile.'}
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
        />
      )}
      {view === 'ready' && me && (
        <>
          {/* UI round 3: the website profile header (routes/profile.tsx ph-hero) as a card: avatar left with the
              name and headline beside it, the verified badge, the contact lines with their icons, then the website's
              compact "Edit profile" / "View CV" buttons. */}
          <Card testID="profile.hero" style={styles.hero}>
            <AvatarSection testID="profile.hero.top" avatarUrl={me.avatarUrl} name={name}>
              <AppText testID="profile.name" variant="title" numberOfLines={2}>
                {name}
              </AppText>
              {headline ? (
                <AppText
                  testID="profile.headline"
                  variant="secondary"
                  color="mutedForeground"
                >
                  {headline}
                </AppText>
              ) : null}
            </AvatarSection>
            {details?.verified ? (
              <View style={styles.badge}>
                <Pill testID="profile.verified" label={details.verified} tone="brand" icon={ICONS.verified} />
              </View>
            ) : null}
            <View style={styles.contacts}>
              {details?.location ? (
                <ContactLine testID="profile.location" icon={ICONS.location}>
                  {details.location}
                </ContactLine>
              ) : null}
              <ContactLine testID="profile.email" icon={ICONS.mail}>
                {me.email ?? ''}
              </ContactLine>
              {details?.phone ? (
                <ContactLine testID="profile.phone" icon={ICONS.phone} tabular>
                  {details.phone}
                </ContactLine>
              ) : null}
            </View>
            {!heroCta ? (
              <View testID="profile.hero.actions" style={[styles.actions, stackActions && styles.actionsStacked]}>
                {/* Round 3 review: two equal halves, so the card is balanced; stacked at a large font (round 4). */}
                <View testID="profile.hero.edit.slot" style={styles.action}>
                  <Button
                    testID="profile.hero.edit"
                    label="Edit profile"
                    icon={ICONS.edit}
                    variant="outline"
                    size="sm"
                    onPress={openBuilder}
                  />
                </View>
                <View testID="profile.hero.cv.slot" style={styles.action}>
                  <Button
                    testID="profile.hero.cv"
                    label="View CV"
                    icon={ICONS.download}
                    variant="brand"
                    size="sm"
                    onPress={openCv}
                  />
                </View>
              </View>
            ) : null}
          </Card>

          {details ? (
            <View style={styles.statsWrap}>
              <ProfileStats stats={details.stats} />
            </View>
          ) : null}

          {heroCta ? (
            <View testID="profile.strength" style={styles.strength}>
              <View testID="profile.empty" style={styles.empty}>
                <AppText variant="heading" align="center" accessibilityRole="header">
                  Your CV hasn&apos;t been built yet
                </AppText>
                <AppText variant="secondary" color="mutedForeground" align="center">
                  ApronHanger builds your professional CV from a single structured form. Once it&apos;s done,
                  you can Quick Apply to any verified role with one tap.
                </AppText>
              </View>
              <Button testID="profile.edit" label="Build my CV" onPress={openBuilder} />
            </View>
          ) : (
            <View testID="profile.strength" style={styles.strength}>
              <View style={styles.strengthRow}>
                <CompletenessRing testID="profile.completeness" percent={completeness} />
                <View style={styles.strengthText}>
                  <AppText variant="rowTitle">Profile strength</AppText>
                  <AppText testID="profile.strength.subtitle" variant="secondary" color="mutedForeground">
                    {`${doneCount} of ${checklist.length} complete`}
                  </AppText>
                </View>
              </View>
              {/* Website ProfileStrengthCard: every item, a check when done, an empty circle when not. */}
              <View testID="profile.checklist" style={styles.checklist}>
                {checklist.map((item, i) => (
                  <PressableScale
                    key={item.key}
                    testID={`profile.checklist.${i}`}
                    accessibilityLabel={`${item.label}, ${item.done ? 'complete' : 'not complete'}`}
                    accessibilityRole={item.done ? 'text' : 'button'}
                    accessibilityHint={item.done ? undefined : 'Opens the profile builder'}
                    disabled={item.done}
                    pressScale={1}
                    hitSlop={CHECK_SLOP}
                    onPress={item.done ? undefined : () => openStep(item.step)}
                    style={styles.check}
                  >
                    <Icon
                      testID={`profile.checklist.${i}.icon`}
                      name={item.done ? ICONS.done : ICONS.todo}
                      size={CHECK_ICON}
                      tintColor={item.done ? colors.brand : colors.mutedForeground}
                    />
                    <AppText
                      variant="secondary"
                      color={item.done ? 'foreground' : 'mutedForeground'}
                      style={styles.flex}
                    >
                      {item.label}
                    </AppText>
                  </PressableScale>
                ))}
              </View>
              {completeness < 100 ? (
                <Button
                  testID="profile.strength.complete"
                  label="Complete profile"
                  variant="secondary"
                  size="md"
                  fullWidth
                  onPress={openBuilder}
                />
              ) : null}
            </View>
          )}
          {details ? <ProfileSections view={details} onEdit={editSection} /> : null}
        </>
      )}

      <ListGroup testID="profile.group.profile" header="Profile" separatorInset={ROW_INSET}>
        {!heroCta ? (
          <ListRow
            testID="profile.edit"
            title="Edit profile"
            leading={<Icon name={ICONS.edit} size={ICON_SIZE} tintColor={colors.brand} />}
            onPress={openBuilder}
          />
        ) : null}
        <ListRow
          testID="profile.cv"
          title="My CV"
          leading={<Icon name={ICONS.cv} size={ICON_SIZE} tintColor={colors.brand} />}
          onPress={openCv}
        />
      </ListGroup>
      <ListGroup testID="profile.group.account" header="Account" separatorInset={ROW_INSET}>
        <ListRow
          testID="profile.settings"
          title="Settings"
          leading={<Icon name={ICONS.settings} size={ICON_SIZE} tintColor={colors.brand} />}
          onPress={() => router.push('/settings')}
        />
        <ListRow
          testID="profile.signout"
          title="Sign out"
          leading={<Icon name={ICONS.signOut} size={ICON_SIZE} tintColor={colors.mutedForeground} />}
          trailing="none"
          onPress={() => void signOut('user')}
        />
      </ListGroup>
      {/* D33: the footer closes the page (no strip of background under it). */}
      <AppFooter testID="profile.footer" />
    </Screen>
  );
}

/** The website ph-contact-item: a 14-pt brand icon and a 12-pt muted line. */
function ContactLine({
  testID,
  icon,
  tabular,
  children,
}: {
  testID: string;
  icon: SymbolViewProps['name'];
  tabular?: boolean;
  children: ReactNode;
}) {
  return (
    <View style={styles.contact}>
      <Icon testID={`${testID}.icon`} name={icon} size={14} tintColor={colors.brand} style={styles.contactIcon} />
      <AppText
        testID={testID}
        variant="secondary"
        color="mutedForeground"
        tabular={tabular}
        style={styles.contactText}
      >
        {children}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { marginTop: spacing['4'], marginHorizontal: spacing['4'], gap: spacing['3'] },
  loadingRow: { flexDirection: 'row', alignItems: 'center', gap: spacing['4'] },
  loadingLines: { flex: 1, gap: spacing['2'] },
  badge: { alignSelf: 'flex-start', maxWidth: '100%' },
  contacts: { gap: spacing['2'] },
  // Wrapped lines (large text) keep the icon beside the first line.
  contact: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing['2'] },
  contactIcon: { marginTop: 2 },
  contactText: { flexShrink: 1 },
  actions: { flexDirection: 'row', gap: spacing['2'], paddingTop: spacing['1'] },
  action: { flex: 1 },
  actionsStacked: { flexDirection: 'column' },
  statsWrap: { marginTop: spacing['4'] },
  empty: { gap: spacing['2'] },
  strength: {
    marginTop: spacing['6'],
    marginHorizontal: spacing['4'],
    padding: spacing['4'],
    gap: spacing['4'],
    // D33: the website card (as the application cards): white, radius 16, faint edge, card shadow.
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.cardEdge,
    boxShadow: shadows.card,
  },
  strengthRow: { flexDirection: 'row', alignItems: 'center', gap: spacing['4'] },
  strengthText: { flex: 1, gap: spacing['0.5'] },
  checklist: { gap: spacing['0.5'] },
  check: { flexDirection: 'row', alignItems: 'center', gap: spacing['2'], minHeight: CHECK_ROW },
  flex: { flex: 1 },
});
