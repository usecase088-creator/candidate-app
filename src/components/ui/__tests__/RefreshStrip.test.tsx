import { act } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';

import { colors } from '@/theme/tokens';
import { renderWithProviders, screen } from '@/test/render';

import { RefreshStrip, useBrandRefresh } from '../RefreshStrip';

const flat = (s: unknown) => StyleSheet.flatten(s as never) ?? {};
const hidden = { includeHiddenElements: true } as const;

afterEach(() => {
  jest.useRealTimers();
});

function Host({ refreshing, onRefresh }: { refreshing: boolean; onRefresh: () => void }) {
  const { refreshControl, pulled } = useBrandRefresh(refreshing, onRefresh);
  return (
    <View testID="host">
      <View testID="list" {...{ refreshControl }} />
      <Text testID="pulled">{pulled ? 'pulled' : 'quiet'}</Text>
      <RefreshStrip testID="strip" visible={refreshing && !pulled} />
    </View>
  );
}

describe('useBrandRefresh', () => {
  it('the native control is brand-tinted on a surface disc and only spins after the user pulled', async () => {
    const onRefresh = jest.fn();
    const r = await renderWithProviders(<Host refreshing={false} onRefresh={onRefresh} />);
    const control = () => screen.getByTestId('list').props.refreshControl;
    expect(control().props).toMatchObject({
      refreshing: false,
      tintColor: colors.brand,
      colors: [colors.brand],
      progressBackgroundColor: colors.surface,
    });
    // A background refetch (focus, reconnect) does not pop the disc.
    await r.rerender(<Host refreshing onRefresh={onRefresh} />);
    expect(control().props.refreshing).toBe(false);
    expect(screen.getByTestId('pulled')).toHaveTextContent('quiet');
    await r.rerender(<Host refreshing={false} onRefresh={onRefresh} />);
    // The user pulls: the disc spins until the refetch ends.
    await act(async () => {
      control().props.onRefresh();
    });
    expect(onRefresh).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('pulled')).toHaveTextContent('pulled');
    await r.rerender(<Host refreshing onRefresh={onRefresh} />);
    expect(control().props.refreshing).toBe(true);
    await r.rerender(<Host refreshing={false} onRefresh={onRefresh} />);
    expect(control().props.refreshing).toBe(false);
    expect(screen.getByTestId('pulled')).toHaveTextContent('quiet');
  });

  it('Android keeps the disc small', async () => {
    const os = Platform.OS;
    Platform.OS = 'android';
    try {
      await renderWithProviders(<Host refreshing={false} onRefresh={() => {}} />);
      expect(screen.getByTestId('list').props.refreshControl.props.size).toBe('default');
    } finally {
      Platform.OS = os;
    }
  });
});

describe('RefreshStrip', () => {
  it('a 2-pt loader bar pinned to the top edge when visible, nothing otherwise', async () => {
    const r = await renderWithProviders(<RefreshStrip testID="s" visible={false} />);
    expect(screen.queryByTestId('s', hidden)).toBeNull();
    await r.rerender(<RefreshStrip testID="s" visible />);
    const wrap = screen.getByTestId('s', hidden);
    expect(flat(wrap.props.style)).toMatchObject({ position: 'absolute', top: 0, left: 0, right: 0 });
    expect(wrap).toHaveProp('pointerEvents', 'none');
    expect(screen.getByTestId('s.bar', hidden)).toBeOnTheScreen();
  });
});
