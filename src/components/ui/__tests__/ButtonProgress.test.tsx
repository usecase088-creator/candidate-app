// "Button to progress" and the touch "magnetic button" (client list 2026-12-18).
// Progress: the label goes, the button becomes a thin bar that fills, then turns back with a check.
// Magnetic: on press the button leans toward the finger, the label a little further, and springs back on release.
import { Text } from 'react-native';

import { act, fireEvent, renderWithProviders, screen } from '@/test/render';

import { Button } from '../Button';
import { magnetPull, PressableScale } from '../PressableScale';

const wait = (ms: number) => act(() => new Promise((r) => setTimeout(r, ms)));

describe('Button: progress', () => {
  it('shows a bar filled to the progress and is busy and locked', async () => {
    const onPress = jest.fn();
    await renderWithProviders(<Button testID="b" label="Submit" progress={0.4} onPress={onPress} />);
    expect(screen.getByTestId('b.progress')).toBeOnTheScreen();
    expect(screen.getByTestId('b.progress.fill')).toHaveStyle({ width: '40%' });
    expect(screen.getByTestId('b')).toBeDisabled();
    expect(screen.getByTestId('b').props.accessibilityState).toMatchObject({ busy: true });
    expect(screen.getByTestId('b').props.accessibilityValue).toMatchObject({ min: 0, max: 100, now: 40 });
    await fireEvent.press(screen.getByTestId('b'));
    expect(onPress).not.toHaveBeenCalled();
  });

  it('clamps the fill between 0 and 100 %', async () => {
    await renderWithProviders(<Button testID="b" label="Submit" progress={1.7} />);
    expect(screen.getByTestId('b.progress.fill')).toHaveStyle({ width: '100%' });
  });

  it('indeterminate: a sweeping segment instead of a fill', async () => {
    await renderWithProviders(<Button testID="b" label="Accept" progress="indeterminate" />);
    expect(screen.getByTestId('b.progress.sweep')).toBeOnTheScreen();
    expect(screen.queryByTestId('b.progress.fill')).toBeNull();
  });

  it('the label stays for screen readers while the bar shows', async () => {
    await renderWithProviders(<Button testID="b" label="Accept" progress="indeterminate" />);
    expect(screen.getByTestId('b').props.accessibilityLabel).toBe('Accept');
  });

  it('success: a check for a moment, then back to the label', async () => {
    const view = await renderWithProviders(<Button testID="b" label="Accept" progress="indeterminate" />);
    await view.rerender(<Button testID="b" label="Accept" success />);
    expect(screen.getByTestId('b.success')).toBeOnTheScreen();
    expect(screen.queryByTestId('b.progress')).toBeNull();
    await wait(800);
    expect(screen.queryByTestId('b.success')).toBeNull();
    expect(screen.getByText('Accept')).toBeOnTheScreen();
  });

  it('idle: no bar, no check', async () => {
    await renderWithProviders(<Button testID="b" label="Accept" />);
    expect(screen.queryByTestId('b.progress')).toBeNull();
    expect(screen.queryByTestId('b.success')).toBeNull();
  });
});

describe('magnetic press', () => {
  it('magnetPull leans toward the finger by the factor, capped', () => {
    expect(magnetPull(180, 24, 200, 48, 0.15)).toEqual({ x: 12, y: 0 });
    expect(magnetPull(100, 24, 200, 48, 0.15)).toEqual({ x: 0, y: 0 });
    expect(magnetPull(60, 0, 200, 48, 0.15)).toEqual({ x: -6, y: -3.6 });
    // Never more than 12 pt, however wide the button.
    expect(magnetPull(1000, 24, 200, 48, 0.15).x).toBe(12);
  });

  it('reports the finger offset on press and zero on release', async () => {
    const onMagnet = jest.fn();
    await renderWithProviders(
      <PressableScale testID="p" magnetic onMagnet={onMagnet}>
        <Text>Apply</Text>
      </PressableScale>,
    );
    const p = screen.getByTestId('p');
    await fireEvent(p, 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 200, height: 48 } } });
    await fireEvent(p, 'pressIn', { nativeEvent: { locationX: 180, locationY: 24 } });
    expect(onMagnet).toHaveBeenLastCalledWith(80, 0);
    await fireEvent(p, 'pressOut', { nativeEvent: {} });
    expect(onMagnet).toHaveBeenLastCalledWith(0, 0);
  });

  it('is off unless asked for', async () => {
    const onMagnet = jest.fn();
    await renderWithProviders(
      <PressableScale testID="p" onMagnet={onMagnet}>
        <Text>Apply</Text>
      </PressableScale>,
    );
    await fireEvent(screen.getByTestId('p'), 'pressIn', { nativeEvent: { locationX: 180, locationY: 24 } });
    expect(onMagnet).not.toHaveBeenCalled();
  });

  it('a magnetic Button still presses', async () => {
    const onPress = jest.fn();
    await renderWithProviders(<Button testID="b" label="Apply now" magnetic onPress={onPress} />);
    await fireEvent.press(screen.getByTestId('b'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
