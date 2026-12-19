import { useState } from 'react';
import { AccessibilityInfo, StyleSheet } from 'react-native';

import type { CustomFieldResponses } from '@/api/schemas/applications';
import { jobQuestions } from '@/test/fixtures/applications';
import { fireEvent, renderWithProviders, screen } from '@/test/render';

import { CustomFieldSchema } from '@/api/schemas/applications';
import { colors, radius, shadows } from '@/theme/tokens';

import { JobQuestionsForm } from '../JobQuestionsForm';

const fields = jobQuestions.map((q) => CustomFieldSchema.parse(q));

/** Keeps the answers the way a screen does, and exposes them for the test. */
function Harness({
  initial = {},
  onValues,
}: {
  initial?: CustomFieldResponses;
  onValues?: (v: CustomFieldResponses) => void;
}) {
  const [values, setValues] = useState<CustomFieldResponses>(initial);
  return (
    <JobQuestionsForm
      testID="q"
      title="Answer these job-specific questions"
      fields={fields}
      values={values}
      onChange={(v) => {
        setValues(v);
        onValues?.(v);
      }}
    />
  );
}

describe('rendering', () => {
  it('shows the title, and every question with a star on the required ones', async () => {
    await renderWithProviders(<Harness />);
    expect(screen.getByText('Answer these job-specific questions')).toBeTruthy();
    expect(screen.getByText('Which imaging machines have you operated? *')).toBeTruthy();
    expect(screen.getByText('Anything else the hospital should know?')).toBeTruthy();
    expect(screen.getByText('Scans you handle per day *')).toBeTruthy();
    expect(screen.getByText('Preferred shift *')).toBeTruthy();
    expect(screen.getByText('I hold a valid radiation safety certificate *')).toBeTruthy();
  });

  it('renders nothing when the job has no questions', async () => {
    await renderWithProviders(
      <JobQuestionsForm testID="q" title="T" fields={[]} values={{}} onChange={jest.fn()} />,
    );
    expect(screen.queryByTestId('q')).toBeNull();
  });

  it('every input and choice has an accessibility label', async () => {
    await renderWithProviders(<Harness />);
    // The input is labelled by its visible label (star included); D32 `required` also says so to screen readers.
    expect(screen.getByLabelText('Which imaging machines have you operated? *')).toBeTruthy();
    expect(screen.getByLabelText('Scans you handle per day *')).toBeTruthy();
    expect(screen.getByTestId('q.q_modality').props.accessibilityLabel).toMatch(/, required$/);
    expect(screen.getByTestId('q.q_notes').props.accessibilityLabel).not.toMatch(/required/);
    expect(screen.getByTestId('q.q_modality.required')).toBeTruthy();
    expect(screen.getByTestId('q.q_shift.required')).toBeTruthy();
    expect(screen.getByTestId('q.q_license.required')).toBeTruthy();
    expect(screen.getByLabelText('Evening')).toBeTruthy();
    expect(screen.getByLabelText('Yes')).toBeTruthy();
    expect(screen.getByLabelText('No')).toBeTruthy();
  });

  it('a question with help text and a placeholder shows them', async () => {
    const f = CustomFieldSchema.parse({
      id: 'h',
      label: 'Notice period',
      type: 'text',
      helpText: 'In days',
      placeholder: 'e.g. 30',
    });
    await renderWithProviders(
      <JobQuestionsForm testID="q" title="T" fields={[f]} values={{}} onChange={jest.fn()} />,
    );
    expect(screen.getByText('In days')).toBeTruthy();
    expect(screen.getByPlaceholderText('e.g. 30')).toBeTruthy();
  });
});

describe('answering', () => {
  it('text and long text keep what is typed', async () => {
    const seen: CustomFieldResponses[] = [];
    await renderWithProviders(<Harness onValues={(v) => seen.push(v)} />);
    await fireEvent.changeText(screen.getByTestId('q.q_modality'), '128-slice CT');
    await fireEvent.changeText(screen.getByTestId('q.q_notes'), 'Weekend shifts are fine');
    expect(seen.at(-1)).toEqual({ q_modality: '128-slice CT', q_notes: 'Weekend shifts are fine' });
  });

  it('a number box is a number pad and keeps the text as typed', async () => {
    const seen: CustomFieldResponses[] = [];
    await renderWithProviders(<Harness onValues={(v) => seen.push(v)} />);
    expect(screen.getByTestId('q.q_scans').props.keyboardType).toBe('decimal-pad');
    expect(screen.getByTestId('q.q_scans').props.returnKeyType).toBe('done');
    await fireEvent.changeText(screen.getByTestId('q.q_scans'), '1.');
    expect(seen.at(-1)).toEqual({ q_scans: '1.' });
    expect(screen.getByTestId('q.q_scans').props.value).toBe('1.');
  });

  it('a select shows every option as a button and marks the chosen one', async () => {
    const seen: CustomFieldResponses[] = [];
    await renderWithProviders(<Harness onValues={(v) => seen.push(v)} />);
    for (const i of [0, 1, 2]) expect(screen.getByTestId(`q.q_shift.option.${i}`)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('q.q_shift.option.1'));
    expect(seen.at(-1)).toEqual({ q_shift: 'Evening' });
    expect(screen.getByTestId('q.q_shift.option.1').props.accessibilityState.checked).toBe(true);
    expect(screen.getByTestId('q.q_shift.option.0').props.accessibilityState.checked).toBe(false);
    await fireEvent.press(screen.getByTestId('q.q_shift.option.2'));
    expect(seen.at(-1)).toEqual({ q_shift: 'Night' });
  });

  it('a yes/no question stores true or false, and No counts as an answer', async () => {
    const seen: CustomFieldResponses[] = [];
    await renderWithProviders(<Harness onValues={(v) => seen.push(v)} />);
    expect(screen.getByTestId('q.q_license.yes').props.accessibilityState.checked).toBe(false);
    await fireEvent.press(screen.getByTestId('q.q_license.no'));
    expect(seen.at(-1)).toEqual({ q_license: false });
    expect(screen.getByTestId('q.q_license.no').props.accessibilityState.checked).toBe(true);
    await fireEvent.press(screen.getByTestId('q.q_license.yes'));
    expect(seen.at(-1)).toEqual({ q_license: true });
  });

  it('shows answers that were already there (coming back to the screen)', async () => {
    await renderWithProviders(<Harness initial={{ q_modality: 'MRI', q_shift: 'Night', q_license: true }} />);
    expect(screen.getByTestId('q.q_modality').props.value).toBe('MRI');
    expect(screen.getByTestId('q.q_shift.option.2').props.accessibilityState.checked).toBe(true);
    expect(screen.getByTestId('q.q_license.yes').props.accessibilityState.checked).toBe(true);
  });

  it('an unknown question type is a plain text box', async () => {
    const f = CustomFieldSchema.parse({ id: 'd', label: 'Date available', type: 'date' });
    const seen: CustomFieldResponses[] = [];
    await renderWithProviders(
      <JobQuestionsForm testID="q" title="T" fields={[f]} values={{}} onChange={(v) => seen.push(v)} />,
    );
    await fireEvent.changeText(screen.getByTestId('q.d'), '1 Nov');
    expect(seen.at(-1)).toEqual({ d: '1 Nov' });
  });
});

// Review D35 (#24): questions without a hospital placeholder were blank boxes, and the questions sat loose on the grey
// while the choices above are white cards.
describe('review D35', () => {
  it('a box without a placeholder of its own gets a plain one', async () => {
    await renderWithProviders(<Harness />);
    expect(screen.getByTestId('q.q_scans').props.placeholder).toBe('Enter a number');
    expect(screen.getByTestId('q.q_notes').props.placeholder).toBe('Type your answer');
  });

  it('the questions sit in one white card', async () => {
    await renderWithProviders(<Harness />);
    expect(StyleSheet.flatten(screen.getByTestId('q').props.style)).toMatchObject({
      backgroundColor: colors.surface,
      borderRadius: radius.card,
      boxShadow: shadows.card,
    });
  });
});

describe('disabled and errors', () => {
  it('blocks typing and choosing while an application is being sent', async () => {
    const onChange = jest.fn();
    await renderWithProviders(
      <JobQuestionsForm testID="q" title="T" fields={fields} values={{}} onChange={onChange} disabled />,
    );
    expect(screen.getByTestId('q.q_modality').props.editable).toBe(false);
    await fireEvent.press(screen.getByTestId('q.q_shift.option.0'));
    await fireEvent.press(screen.getByTestId('q.q_license.yes'));
    expect(onChange).not.toHaveBeenCalled();
    // R3 #12: the chips say so too (they used to look and sound enabled while ignoring taps).
    expect(screen.getByTestId('q.q_shift.option.0')).toBeDisabled();
    expect(screen.getByTestId('q.q_license.yes')).toBeDisabled();
  });

  it('a choice question is a radio group named by its question, "required" and its error (R3 a11y P2-12)', async () => {
    const { rerender } = await renderWithProviders(
      <JobQuestionsForm testID="q" title="T" fields={fields} values={{}} onChange={jest.fn()} />,
    );
    const group = screen.getByTestId('q.q_shift.choices');
    expect(group.props.accessibilityRole).toBe('radiogroup');
    expect(group.props.accessibilityLabel).toBe('Preferred shift, required');
    expect(screen.getByRole('radio', { name: 'Evening', checked: false })).toBeOnTheScreen();
    await rerender(
      <JobQuestionsForm
        testID="q"
        title="T"
        fields={fields}
        values={{}}
        onChange={jest.fn()}
        problem={{ fieldId: 'q_shift', message: '"Preferred shift" is required' }}
      />,
    );
    expect(screen.getByTestId('q.q_shift.choices').props.accessibilityLabel).toBe(
      'Preferred shift, required, "Preferred shift" is required',
    );
  });

  it('speaks a new error of a choice question once (R3 a11y P1-1)', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    announce.mockClear();
    const props = { testID: 'q', title: 'T', fields, values: {}, onChange: jest.fn() };
    const problem = { fieldId: 'q_license', message: 'Pick one' };
    const { rerender } = await renderWithProviders(<JobQuestionsForm {...props} problem={problem} />);
    expect(announce).toHaveBeenCalledWith('Pick one');
    await rerender(<JobQuestionsForm {...props} problem={{ ...problem }} />);
    expect(announce).toHaveBeenCalledTimes(1);
  });

  it('reports where each question sits, for scrolling to an error (R3 #1)', async () => {
    const onLayoutOf = jest.fn(() => jest.fn());
    await renderWithProviders(
      <JobQuestionsForm
        testID="q"
        title="T"
        fields={fields}
        values={{}}
        onChange={jest.fn()}
        onLayoutOf={onLayoutOf}
      />,
    );
    expect(onLayoutOf).toHaveBeenCalledWith('q_modality');
    expect(onLayoutOf).toHaveBeenCalledWith('q_shift');
    expect(screen.getByTestId('q.q_modality.block')).toBeOnTheScreen();
    expect(screen.getByTestId('q.q_license.block')).toBeOnTheScreen();
  });

  // D32: one error placement, under the field it belongs to (was a summary line under all the questions).
  it('shows the first problem under its own field', async () => {
    await renderWithProviders(
      <JobQuestionsForm
        testID="q"
        title="T"
        fields={fields}
        values={{}}
        onChange={jest.fn()}
        problem={{ fieldId: 'q_scans', message: '"Scans you handle per day" is required' }}
      />,
    );
    expect(screen.getByTestId('q.q_scans.error')).toHaveTextContent('"Scans you handle per day" is required');
    expect(screen.queryByTestId('q.q_modality.error')).toBeNull();
  });

  it('a problem with a choice question sits under its chips', async () => {
    await renderWithProviders(
      <JobQuestionsForm
        testID="q"
        title="T"
        fields={fields}
        values={{}}
        onChange={jest.fn()}
        problem={{
          fieldId: 'q_license',
          message: '"I hold a valid radiation safety certificate" is required',
        }}
      />,
    );
    expect(screen.getByTestId('q.q_license.error')).toHaveTextContent(
      '"I hold a valid radiation safety certificate" is required',
    );
  });
});
