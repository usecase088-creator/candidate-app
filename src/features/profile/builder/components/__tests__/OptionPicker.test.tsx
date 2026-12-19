import { useState } from 'react';

import { fireEvent, renderWithProviders, screen, within } from '@/test/render';

import { OptionPicker } from '../OptionPicker';

// The panel is modal for screen readers (they use Close), so the tap-outside backdrop is hidden from them.
const backdrop = () => screen.getByTestId('builder.field.state.backdrop', { includeHiddenElements: true });

const STATES = ['Andhra Pradesh', 'Delhi', 'Karnataka', 'Maharashtra', 'Tamil Nadu', 'West Bengal'];

function Harness({ initial = '', onChange }: { initial?: string; onChange?: (v: string) => void }) {
  const [value, setValue] = useState(initial);
  return (
    <OptionPicker
      testID="builder.field.state"
      label="State"
      value={value}
      options={STATES}
      onChange={(v) => {
        setValue(v);
        onChange?.(v);
      }}
    />
  );
}

// D36 item 26: State and Role open as a bottom panel with a search box, not a long list in place.
describe('OptionPicker bottom panel with search (D36 item 26)', () => {
  it('opens a panel titled with the field, a search box and every option; the form stays unchanged', async () => {
    await renderWithProviders(<Harness />);
    expect(screen.queryByTestId('builder.field.state.sheet')).toBeNull();
    await fireEvent.press(screen.getByTestId('builder.field.state'));
    const sheet = screen.getByTestId('builder.field.state.sheet');
    expect(within(sheet).getByRole('header', { name: 'State' })).toBeOnTheScreen();
    expect(screen.getByTestId('builder.field.state.search')).toBeOnTheScreen();
    for (const s of STATES) expect(within(sheet).getByText(s)).toBeOnTheScreen();
  });

  it('typing narrows the list (any part of the name, any case); no match says so', async () => {
    await renderWithProviders(<Harness />);
    await fireEvent.press(screen.getByTestId('builder.field.state'));
    await fireEvent.changeText(screen.getByTestId('builder.field.state.search'), 'nad');
    const sheet = screen.getByTestId('builder.field.state.sheet');
    expect(within(sheet).getByText('Tamil Nadu')).toBeOnTheScreen();
    expect(within(sheet).queryByText('Delhi')).toBeNull();
    await fireEvent.changeText(screen.getByTestId('builder.field.state.search'), 'zzz');
    expect(screen.getByTestId('builder.field.state.empty')).toHaveTextContent('No matches');
  });

  it('choosing an option fills the field and closes the panel', async () => {
    const onChange = jest.fn();
    await renderWithProviders(<Harness onChange={onChange} />);
    await fireEvent.press(screen.getByTestId('builder.field.state'));
    await fireEvent.changeText(screen.getByTestId('builder.field.state.search'), 'maha');
    await fireEvent.press(screen.getByText('Maharashtra'));
    expect(onChange).toHaveBeenCalledWith('Maharashtra');
    expect(screen.queryByTestId('builder.field.state.sheet')).toBeNull();
    expect(screen.getByTestId('builder.field.state.value')).toHaveTextContent('Maharashtra');
  });

  it('the chosen option is marked, and choosing it again clears the field (as before)', async () => {
    const onChange = jest.fn();
    await renderWithProviders(<Harness initial="Delhi" onChange={onChange} />);
    await fireEvent.press(screen.getByTestId('builder.field.state'));
    expect(screen.getByLabelText('Delhi, selected')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('builder.field.state.option.1'));
    expect(onChange).toHaveBeenCalledWith('');
  });

  it('closes without a change from the close button and from the backdrop; a new opening starts with an empty search', async () => {
    const onChange = jest.fn();
    await renderWithProviders(<Harness onChange={onChange} />);
    await fireEvent.press(screen.getByTestId('builder.field.state'));
    await fireEvent.changeText(screen.getByTestId('builder.field.state.search'), 'kar');
    await fireEvent.press(screen.getByTestId('builder.field.state.close'));
    expect(screen.queryByTestId('builder.field.state.sheet')).toBeNull();
    await fireEvent.press(screen.getByTestId('builder.field.state'));
    expect(screen.getByTestId('builder.field.state.search').props.value).toBe('');
    await fireEvent.press(backdrop());
    expect(screen.queryByTestId('builder.field.state.sheet')).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('every pressable is labelled', async () => {
    await renderWithProviders(<Harness />);
    await fireEvent.press(screen.getByTestId('builder.field.state'));
    expect(screen.getByTestId('builder.field.state.close')).toHaveProp('accessibilityLabel', 'Close');
    expect(backdrop()).toHaveProp('accessibilityLabel', 'Close the list');
    expect(screen.getByTestId('builder.field.state.search')).toHaveProp('accessibilityLabel', 'Search State');
  });
});
