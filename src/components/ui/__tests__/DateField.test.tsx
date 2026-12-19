import { fireEvent, renderWithProviders as render, screen, waitFor } from '@/test/render';
import { useState } from 'react';
import { Dimensions, StyleSheet, Text } from 'react-native';

import { colors } from '@/theme/tokens';

import { DateField, fromYmd, toYmd } from '../DateField';

function Host({
  initial = '',
  required = false,
  maximumDate,
}: {
  initial?: string;
  required?: boolean;
  maximumDate?: Date;
}) {
  const [value, setValue] = useState(initial);
  return (
    <>
      <DateField
        testID="f.start"
        label="Start date"
        value={value}
        onChange={setValue}
        required={required}
        maximumDate={maximumDate}
      />
      <DateField testID="f.other" label="Other" value="" onChange={() => undefined} />
      <Text testID="stored">{value}</Text>
    </>
  );
}

/** useWindowDimensions reads Dimensions.get('window'); React Native's Jest setup reports font scale 2 by default. */
let dimensions: jest.SpyInstance | undefined;
function atWindow(width: number, fontScale: number) {
  dimensions = jest
    .spyOn(Dimensions, 'get')
    .mockImplementation(() => ({ width, height: 800, scale: 3, fontScale }));
}
afterEach(() => dimensions?.mockRestore());

describe('date helpers (the website keeps dates as YYYY-MM-DD)', () => {
  it('turns a picked day into YYYY-MM-DD in local time, never shifted by the time zone', async () => {
    expect(toYmd(new Date(2021, 7, 1, 0, 30))).toBe('2021-08-01');
    expect(toYmd(new Date(2021, 11, 31, 23, 59))).toBe('2021-12-31');
  });

  it('reads YYYY-MM-DD back as that local day, and anything else as nothing', async () => {
    const d = fromYmd('2021-08-01')!;
    expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2021, 7, 1]);
    expect(fromYmd('')).toBeNull();
    expect(fromYmd('2021-02-30')).toBeNull();
    expect(fromYmd('01/08/2021')).toBeNull();
  });
});

describe('DateField with the app calendar sheet', () => {
  it('shows "Select date" when empty, with a label for screen readers', async () => {
    await render(<Host />);
    expect(screen.getByTestId('f.start')).toHaveTextContent('Select date');
    expect(screen.getByTestId('f.start')).toHaveProp('accessibilityLabel', 'Start date, not set');
    expect(screen.queryByTestId('calendar.sheet')).toBeNull();
  });

  it('shows a month-only date saved by the website (2018-01) as the first of that month, and keeps it until a new pick', async () => {
    await render(<Host initial="2018-01" />);
    expect(screen.getByTestId('f.start')).toHaveTextContent('1 Jan 2018');
    expect(screen.getByTestId('stored')).toHaveTextContent('2018-01');
  });

  it('shows a saved date in words on one line', async () => {
    await render(<Host initial="2021-08-01" />);
    expect(screen.getByTestId('f.start')).toHaveTextContent('1 Aug 2021');
    expect(screen.getByTestId('f.start')).toHaveProp('accessibilityLabel', 'Start date, 1 Aug 2021');
    expect(screen.getByTestId('f.start.value')).toHaveProp('numberOfLines', 1);
  });

  it('opens the calendar on the saved month with that day selected', async () => {
    await render(<Host initial="2020-01-15" />);
    await fireEvent.press(screen.getByTestId('f.start'));
    expect(screen.getByTestId('calendar.title')).toHaveTextContent('January 2020');
    expect(screen.getByTestId('calendar.day.2020-01-15')).toHaveProp(
      'accessibilityState',
      expect.objectContaining({ selected: true }),
    );
  });

  it('a tapped day is kept only after Done, as YYYY-MM-DD', async () => {
    await render(<Host initial="2020-01-15" />);
    await fireEvent.press(screen.getByTestId('f.start'));
    await fireEvent.press(screen.getByTestId('calendar.day.2020-01-09'));
    expect(screen.getByTestId('stored')).toHaveTextContent('2020-01-15');
    await fireEvent.press(screen.getByTestId('f.start.done'));
    expect(screen.getByTestId('stored')).toHaveTextContent('2020-01-09');
    expect(screen.getByTestId('f.start')).toHaveTextContent('9 Jan 2020');
    await waitFor(() => expect(screen.queryByTestId('calendar.sheet')).toBeNull());
  });

  it('Cancel leaves the date as it was', async () => {
    await render(<Host initial="2020-01-15" />);
    await fireEvent.press(screen.getByTestId('f.start'));
    await fireEvent.press(screen.getByTestId('calendar.day.2020-01-09'));
    await fireEvent.press(screen.getByTestId('f.start.cancel'));
    expect(screen.getByTestId('stored')).toHaveTextContent('2020-01-15');
    await waitFor(() => expect(screen.queryByTestId('calendar.sheet')).toBeNull());
  });

  it('a tap outside the sheet leaves the date as it was', async () => {
    await render(<Host initial="2020-01-15" />);
    await fireEvent.press(screen.getByTestId('f.start'));
    await fireEvent.press(screen.getByTestId('calendar.day.2020-01-09'));
    await fireEvent.press(screen.getByTestId('f.start.backdrop'));
    expect(screen.getByTestId('stored')).toHaveTextContent('2020-01-15');
    await waitFor(() => expect(screen.queryByTestId('calendar.sheet')).toBeNull());
  });

  it('the arrows move a month at a time and the grid shows that month', async () => {
    await render(<Host initial="2020-01-15" />);
    await fireEvent.press(screen.getByTestId('f.start'));
    await fireEvent.press(screen.getByTestId('calendar.next'));
    expect(screen.getByTestId('calendar.title')).toHaveTextContent('February 2020');
    expect(screen.getByTestId('calendar.day.2020-02-29')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('calendar.prev'));
    await fireEvent.press(screen.getByTestId('calendar.prev'));
    expect(screen.getByTestId('calendar.title')).toHaveTextContent('December 2019');
  });

  it('days after the maximum date are disabled and the next arrow stops at that month', async () => {
    await render(<Host initial="2026-12-10" maximumDate={new Date(2026, 11, 12)} />);
    await fireEvent.press(screen.getByTestId('f.start'));
    expect(screen.getByTestId('calendar.day.2026-12-13')).toHaveProp(
      'accessibilityState',
      expect.objectContaining({ disabled: true }),
    );
    expect(screen.getByTestId('calendar.day.2026-12-12')).toHaveProp(
      'accessibilityState',
      expect.objectContaining({ disabled: false }),
    );
    expect(screen.getByTestId('calendar.next')).toHaveProp(
      'accessibilityState',
      expect.objectContaining({ disabled: true }),
    );
    await fireEvent.press(screen.getByTestId('calendar.day.2026-12-13'));
    await fireEvent.press(screen.getByTestId('f.start.done'));
    expect(screen.getByTestId('stored')).toHaveTextContent('2026-12-10');
  });

  it('tapping the title opens a year picker that jumps decades in one tap', async () => {
    await render(<Host initial="2020-06-15" maximumDate={new Date(2026, 11, 12)} />);
    await fireEvent.press(screen.getByTestId('f.start'));
    await fireEvent.press(screen.getByTestId('calendar.title'));
    expect(screen.getByTestId('calendar.years')).toBeTruthy();
    expect(screen.queryByTestId('calendar.grid')).toBeNull();
    expect(screen.getByTestId('calendar.year.1990')).toBeTruthy();
    expect(screen.queryByTestId('calendar.year.2027')).toBeNull();
    await fireEvent.press(screen.getByTestId('calendar.year.1998'));
    expect(screen.getByTestId('calendar.title')).toHaveTextContent('June 1998');
    expect(screen.getByTestId('calendar.day.1998-06-01')).toBeTruthy();
  });

  it('an optional date can be cleared', async () => {
    await render(<Host initial="2021-08-01" />);
    await fireEvent.press(screen.getByTestId('f.start.clear'));
    expect(screen.getByTestId('stored')).toHaveTextContent('');
  });

  it('a required date has no Clear', async () => {
    await render(<Host initial="2021-08-01" required />);
    expect(screen.queryByTestId('f.start.clear')).toBeNull();
  });

  it('keeps the date and Clear side by side at normal text', async () => {
    atWindow(360, 1);
    await render(<Host initial="2021-08-01" />);
    expect(StyleSheet.flatten(screen.getByTestId('f.start.row').props.style).flexDirection).toBe('row');
  });

  it('stacks Clear under the field at large text, so the date is never squeezed onto two lines', async () => {
    atWindow(360, 2);
    await render(<Host initial="2021-08-01" />);
    expect(StyleSheet.flatten(screen.getByTestId('f.start.row').props.style).flexDirection).toBe('column');
    expect(screen.getByTestId('f.start.clear')).toBeTruthy();
  });
});

// R2 issue 9: one required marker across the app, the red `errorText` asterisk TextInput already uses.
describe('DateField required marker', () => {
  it('a required date shows the red asterisk as its own text after the label', async () => {
    await render(<Host required />);
    const asterisk = screen.getByTestId('f.start.required');
    expect(asterisk).toHaveTextContent('*');
    expect(StyleSheet.flatten(asterisk.props.style).color).toBe(colors.errorText);
    expect(screen.queryByTestId('f.other.required')).toBeNull();
  });
});
