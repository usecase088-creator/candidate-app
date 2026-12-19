// D36 item 26: a long single choice (State, Role) opens as a bottom panel with a search box. Same look as the
// calendar sheet (overlay, rounded top, grabber); core Modal only, no new library. Fits 320 pt; at large text the
// rows wrap and the list scrolls inside a panel capped at 85% of the screen.
import { useMemo, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, radius, spacing } from '@/theme/tokens';

import { Icon } from './Icon';
import { keyboardBehavior } from './keyboardBehavior';
import { ListRow } from './ListRow';
import { PressableScale } from './PressableScale';
import { SearchField } from './SearchField';
import { Separator } from './Separator';
import { AppText } from './Text';

type Props = {
  /** Parts: `{testID}.sheet`, `.search`, `.option.<n>` (n = place in `options`), `.empty`, `.close`, `.backdrop`. */
  testID: string;
  title: string;
  visible: boolean;
  value: string;
  options: readonly string[];
  onPick: (option: string) => void;
  onClose: () => void;
};

const CHECK = { ios: 'checkmark', android: 'check', web: 'check' } as const;
const CLOSE = { ios: 'xmark', android: 'close', web: 'close' } as const;

/** Case-insensitive "contains" match, kept in the original order; the index is the option's place in the full list. */
export function filterOptions(options: readonly string[], query: string): { option: string; index: number }[] {
  const q = query.trim().toLowerCase();
  return options
    .map((option, index) => ({ option, index }))
    .filter(({ option }) => q === '' || option.toLowerCase().includes(q));
}

/** Mounted on each opening, so the search always starts empty. */
export function PickerSheet(props: Props) {
  return props.visible ? <Sheet {...props} /> : null;
}

function Sheet({ testID, title, value, options, onPick, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const shown = useMemo(() => filterOptions(options, query), [options, query]);

  return (
    <Modal transparent animationType="slide" visible onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView style={styles.fill} behavior={keyboardBehavior}>
        <Pressable
          testID={`${testID}.backdrop`}
          style={styles.backdrop}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close the list"
        />
        <View
          testID={`${testID}.sheet`}
          style={[styles.sheet, { paddingBottom: insets.bottom + spacing['2'] }]}
          accessibilityViewIsModal
        >
          <View style={styles.grabber} />
          <View style={styles.header}>
            <AppText variant="rowTitle" accessibilityRole="header" style={styles.title}>
              {title}
            </AppText>
            <PressableScale
              testID={`${testID}.close`}
              accessibilityRole="button"
              accessibilityLabel="Close"
              onPress={onClose}
              style={styles.close}
            >
              <Icon name={CLOSE} size={22} tintColor={colors.mutedForeground} />
            </PressableScale>
          </View>
          <SearchField
            testID={`${testID}.search`}
            accessibilityLabel={`Search ${title}`}
            placeholder="Search"
            value={query}
            onChangeText={setQuery}
            returnKeyType="done"
          />
          <FlatList
            data={shown}
            keyExtractor={(o) => o.option}
            keyboardShouldPersistTaps="handled"
            ItemSeparatorComponent={() => <Separator inset={spacing['4']} />}
            ListEmptyComponent={
              <AppText testID={`${testID}.empty`} color="mutedForeground" style={styles.empty}>
                No matches
              </AppText>
            }
            renderItem={({ item }) => {
              const selected = value === item.option;
              return (
                <ListRow
                  testID={`${testID}.option.${item.index}`}
                  title={item.option}
                  titleNumberOfLines={3}
                  accessibilityLabel={selected ? `${item.option}, selected` : item.option}
                  accessibilityState={{ selected }}
                  trailing={selected ? <Icon name={CHECK} size={20} tintColor={colors.brand} /> : 'none'}
                  haptic="selection"
                  onPress={() => onPick(item.option)}
                />
              );
            }}
            style={styles.list}
          />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  backdrop: { flex: 1, backgroundColor: colors.overlay },
  sheet: {
    maxHeight: '85%',
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingTop: spacing['2'],
    gap: spacing['2'],
  },
  grabber: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: radius.full,
    backgroundColor: colors.border,
    marginBottom: spacing['1'],
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing['2'], paddingLeft: spacing['4'] },
  title: { flex: 1 },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  list: { flexGrow: 0 },
  empty: { paddingHorizontal: spacing['4'], paddingVertical: spacing['4'] },
});
