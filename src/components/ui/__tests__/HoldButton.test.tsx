// Hold to confirm (client list 2026-12-18): the final answers (Decline, Reject Offer) fill while held and fire only
// when the fill is complete. A tap explains, a screen reader or Reduce Motion gets the old "are you sure?" dialog.
import { AccessibilityInfo } from 'react-native';

import { act, fireEvent, renderWithProviders, screen, waitFor } from '@/test/render';

import { HOLD_MS, HoldButton } from '../HoldButton';

const confirmDialog = jest.fn<Promise<boolean>, []>();
const onConfirm = jest.fn();

beforeEach(() => {
  jest.restoreAllMocks();
  confirmDialog.mockReset();
  onConfirm.mockReset();
  confirmDialog.mockResolvedValue(true);
});

const show = () =>
  renderWithProviders(
    <HoldButton
      testID="hold"
      label="Decline"
      hint="Hold to decline"
      accessibilityLabel="Decline interview"
      confirmDialog={confirmDialog}
      onConfirm={onConfirm}
    />,
  );

const wait = (ms: number) => act(() => new Promise((r) => setTimeout(r, ms)));

describe('HoldButton', () => {
  it('fires once the fill completes while held, with no dialog', async () => {
    await show();
    await fireEvent(screen.getByTestId('hold'), 'pressIn', { nativeEvent: {} });
    await waitFor(() => expect(onConfirm).toHaveBeenCalledTimes(1), { timeout: HOLD_MS + 800 });
    await fireEvent(screen.getByTestId('hold'), 'pressOut', { nativeEvent: {} });
    expect(confirmDialog).not.toHaveBeenCalled();
  });

  it('letting go early drains back and does nothing', async () => {
    await show();
    await fireEvent(screen.getByTestId('hold'), 'pressIn', { nativeEvent: {} });
    await wait(HOLD_MS / 3);
    await fireEvent(screen.getByTestId('hold'), 'pressOut', { nativeEvent: {} });
    await wait(HOLD_MS);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('a tap shows the hint instead of acting', async () => {
    await show();
    await fireEvent.press(screen.getByTestId('hold'));
    expect(screen.getByText('Hold to decline')).toBeOnTheScreen();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('tells screen readers how to use it and keeps the label', async () => {
    await show();
    const button = screen.getByTestId('hold');
    expect(button.props.accessibilityLabel).toBe('Decline interview');
    expect(button.props.accessibilityHint).toBe('Press and hold to confirm. This cannot be undone.');
  });

  it('the activate action asks with the dialog, then confirms', async () => {
    await show();
    await fireEvent(screen.getByTestId('hold'), 'accessibilityAction', { nativeEvent: { actionName: 'activate' } });
    await waitFor(() => expect(onConfirm).toHaveBeenCalledTimes(1));
    expect(confirmDialog).toHaveBeenCalledTimes(1);
  });

  it('the dialog answer "Cancel" changes nothing', async () => {
    confirmDialog.mockResolvedValue(false);
    await show();
    await fireEvent(screen.getByTestId('hold'), 'accessibilityAction', { nativeEvent: { actionName: 'activate' } });
    await waitFor(() => expect(confirmDialog).toHaveBeenCalled());
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('with a screen reader on, a tap opens the dialog (no hold needed)', async () => {
    jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(true);
    await show();
    await waitFor(() => expect(screen.getByTestId('hold.fallback')).toBeOnTheScreen());
    await fireEvent.press(screen.getByTestId('hold'));
    await waitFor(() => expect(onConfirm).toHaveBeenCalledTimes(1));
    expect(confirmDialog).toHaveBeenCalledTimes(1);
  });

  it('disabled: neither the hold nor the action does anything', async () => {
    await renderWithProviders(
      <HoldButton
        testID="hold"
        label="Decline"
        hint="Hold to decline"
        confirmDialog={confirmDialog}
        onConfirm={onConfirm}
        disabled
      />,
    );
    expect(screen.getByTestId('hold')).toBeDisabled();
    await fireEvent(screen.getByTestId('hold'), 'pressIn', { nativeEvent: {} });
    await wait(HOLD_MS + 200);
    expect(onConfirm).not.toHaveBeenCalled();
  });
});
