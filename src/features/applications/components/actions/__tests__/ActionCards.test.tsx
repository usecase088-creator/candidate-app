// The cards where a candidate answers: interview, documents, offer, joining. Real hooks, MSW as the server.
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import * as WebBrowser from 'expo-web-browser';
import { delay, http, HttpResponse } from 'msw';
import { Alert, Linking, StyleSheet } from 'react-native';

import { ApplicationSchema } from '@/api/schemas/applications';
import * as Sharing from 'expo-sharing';
import {
  applied,
  documentsRequested,
  documentsUploaded,
  interviewInPerson,
  interviewVirtual,
  joiningConfirmed,
  offerSent,
} from '@/test/fixtures/applications';
import { installApplicationsBackend } from '@/test/msw/applications';
import { API } from '@/test/msw/handlers';
import { server } from '@/test/msw/server';
import { act, fireEvent, renderWithProviders, screen, waitFor, within } from '@/test/render';
import { installXhrOverFetch } from '@/test/xhrOverFetch';
import { colors, radius } from '@/theme/tokens';

import { HOLD_MS } from '@/components/ui/HoldButton';

import { ActionCard } from '../ActionCard';

jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));
jest.mock('expo-image-picker', () => ({
  launchImageLibraryAsync: jest.fn(),
  launchCameraAsync: jest.fn(),
  requestCameraPermissionsAsync: jest.fn(),
}));
jest.mock('expo-web-browser', () => ({ openBrowserAsync: jest.fn() }));
const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  ...jest.requireActual('expo-router'),
  useRouter: () => ({ push: mockPush }),
}));
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(), shareAsync: jest.fn() }));
jest.mock('expo-file-system', () => ({
  File: { downloadFileAsync: jest.fn() },
  // The offer letter gets its own cache folder, emptied before each download.
  Directory: class {
    exists = false;
    delete() {}
    create() {}
  },
  Paths: { cache: 'file:///cache/' },
}));

const pickDoc = jest.mocked(DocumentPicker.getDocumentAsync);
const gallery = jest.mocked(ImagePicker.launchImageLibraryAsync);
const camera = jest.mocked(ImagePicker.launchCameraAsync);
const askCamera = jest.mocked(ImagePicker.requestCameraPermissionsAsync);
const browser = jest.mocked(WebBrowser.openBrowserAsync);
const share = jest.mocked(Sharing.shareAsync);

let restoreXhr: () => void;
beforeAll(() => {
  restoreXhr = installXhrOverFetch();
});
afterAll(() => restoreXhr());
beforeEach(() => {
  // Only this file's mocks: resetAllMocks would also strip the ones the global test setup relies on.
  for (const m of [pickDoc, gallery, camera, askCamera, browser, share, mockPush]) m.mockReset();
  jest.restoreAllMocks();
  browser.mockResolvedValue({ type: 'dismiss' } as never);
});

const MB = 1024 * 1024;
const show = (row: unknown) => renderWithProviders(<ActionCard application={ApplicationSchema.parse(row)} />);
const setup = (row: Record<string, unknown> & { id: string }) =>
  installApplicationsBackend({ apps: [row] as never });

/** Taps the confirm button of the last native alert. */
function confirmAlert(buttonText: string) {
  const alert = jest.spyOn(Alert, 'alert');
  return {
    alert,
    press: () =>
      alert.mock.calls
        .at(-1)?.[2]
        ?.find((b) => b.text === buttonText)
        ?.onPress?.(),
  };
}

describe('panel colour (the same as the status pill: website colours, Raj 2026-12-12)', () => {
  it.each([
    ['interview invitation: indigo', interviewVirtual, colors.indigoSoft],
    ['documents requested: amber', documentsRequested, colors.amberSoft],
    ['offer sent: green', offerSent, colors.successSoft],
    ['documents submitted: amber', documentsUploaded, colors.amberSoft],
    ['joining confirmed: green', joiningConfirmed, colors.successSoft],
  ])('%s', async (_name, row, fill) => {
    await show(row);
    const panel = screen.getByTestId('action.card');
    expect(StyleSheet.flatten(panel.props.style).backgroundColor).toBe(fill);
  });
});

describe('no card', () => {
  it.each([[applied], [{ ...applied, status: 'Rejected' }], [{ ...applied, status: 'InterviewAccepted' }]])(
    '%#: nothing is shown',
    async (row) => {
      await show(row);
      expect(screen.queryByTestId('action.card')).not.toBeOnTheScreen();
    },
  );
});

describe('interview', () => {
  it('shows date and time in India time, type, a Join Meeting button and the interviewer', async () => {
    await show(interviewVirtual);
    expect(screen.getByText('Interview Scheduled')).toBeOnTheScreen();
    expect(screen.getByText('30 Oct 2026, 7:30 pm')).toBeOnTheScreen();
    // R3 a11y P3-4: the date is big, but it is a value, not a section header.
    expect(screen.getByText('30 Oct 2026, 7:30 pm').props.accessibilityRole).toBe('text');
    expect(screen.getByText('Virtual')).toBeOnTheScreen();
    expect(screen.getByText('Dr. Seed Interviewer')).toBeOnTheScreen();
    // D36 item 18: icon rows (calendar, video, person) instead of the website's "Date: / Type: / Interviewer:" labels;
    // the label is still spoken.
    expect(screen.queryByText('Date:')).not.toBeOnTheScreen();
    expect(screen.queryByText('Type:')).not.toBeOnTheScreen();
    for (const id of ['date', 'type', 'interviewer']) {
      expect(screen.getByTestId(`action.interview.fact.${id}.icon`)).toBeOnTheScreen();
    }
    expect(screen.getByTestId('action.interview.fact.date').props.accessibilityLabel).toBe(
      'Date: 30 Oct 2026, 7:30 pm',
    );
    expect(screen.getByTestId('action.interview.fact.type').props.accessibilityLabel).toBe('Type: Virtual');
    expect(screen.getByTestId('action.interview.fact.interviewer').props.accessibilityLabel).toBe(
      'Interviewer: Dr. Seed Interviewer',
    );
    // Review D35 (#9): a button with a video icon (was the website's inline underlined link).
    expect(screen.queryByText('Link:')).not.toBeOnTheScreen();
    const join = screen.getByTestId('action.interview.join');
    expect(within(join).getByText('Join Meeting')).toBeOnTheScreen();
    expect(screen.getByTestId('action.interview.join.icon')).toBeOnTheScreen();
    await fireEvent.press(join);
    expect(browser).toHaveBeenCalledWith('https://example.org/meet/seed-interview');
  });

  it('in person: the venue, and no link', async () => {
    await show(interviewInPerson);
    expect(screen.getByText('Seed Valley Care Centre, 2nd floor, Bengaluru')).toBeOnTheScreen();
    expect(screen.getByTestId('action.interview.fact.place').props.accessibilityLabel).toBe(
      'Venue: Seed Valley Care Centre, 2nd floor, Bengaluru',
    );
    expect(screen.getByTestId('action.interview.fact.place.icon')).toBeOnTheScreen();
    expect(screen.queryByTestId('action.interview.join')).not.toBeOnTheScreen();
  });

  it('no venue: TBA', async () => {
    await show({ ...interviewInPerson, venue: null });
    expect(screen.getByText('TBA')).toBeOnTheScreen();
  });

  // Review D35 (#1): three widths and styles read as a mess. The answers stack at one width, height and radius (the
  // website's "Request Reschedule" does not fit half a card at 320 pt). The facts stay on one size.
  it('the three answers stack full width at one height and radius', async () => {
    await show(interviewVirtual);
    const size = (text: string) => StyleSheet.flatten(screen.getByText(text).props.style).fontSize;
    expect(size('30 Oct 2026, 7:30 pm')).toBe(size('Virtual'));
    const flat = (id: string) => StyleSheet.flatten(screen.getByTestId(id).props.style);
    expect(flat('action.interview.answers').flexDirection).not.toBe('row');
    for (const id of ['accept', 'reschedule', 'decline']) {
      expect(flat(`action.interview.${id}`).alignSelf).toBe('stretch');
      expect(flat(`action.interview.${id}`).minHeight).toBe(44);
      expect(flat(`action.interview.${id}`).borderRadius).toBe(radius.md);
    }
  });

  // Review D35 (#2): nothing said Decline must be held; a caption under the row says it.
  it('says under the answers that Decline is held to confirm', async () => {
    await show(interviewVirtual);
    expect(screen.getByTestId('action.interview.decline.caption')).toHaveTextContent(
      'Press and hold Decline to confirm',
    );
  });

  // Round 2 review (s33): Accept was brand blue on the indigo panel, Decline bare red text on its own line with an empty
  // band under it. Website CandidateActionCard.tsx:76-143: indigo-200 edge and indigo-900 title on the panel, Accept
  // indigo-600 with a check icon, Request Reschedule outlined indigo, Decline outlined red.
  it('is the website indigo panel: indigo Accept with a check, indigo outline Reschedule, red outline Decline', async () => {
    await show(interviewVirtual);
    const panel = StyleSheet.flatten(screen.getByTestId('action.card').props.style);
    expect(panel).toMatchObject({ borderColor: colors.indigoEdge, borderWidth: 1 });
    expect(StyleSheet.flatten(screen.getByTestId('action.card.title').props.style).color).toBe(
      colors.indigoTitle,
    );
    const style = (id: string) =>
      StyleSheet.flatten(screen.getByTestId(`action.interview.${id}`).props.style);
    expect(style('accept').backgroundColor).toBe(colors.indigoSolid);
    expect(screen.getByTestId('action.interview.accept.icon')).toBeOnTheScreen();
    expect(style('reschedule')).toMatchObject({ borderColor: colors.indigoEdge, borderWidth: 1 });
    expect(
      StyleSheet.flatten(
        within(screen.getByTestId('action.interview.reschedule')).getByText('Request Reschedule').props.style,
      ).color,
    ).toBe(colors.indigoText);
    expect(style('decline')).toMatchObject({ borderColor: colors.destructiveOutlineEdge, borderWidth: 1 });
    expect(
      StyleSheet.flatten(
        within(screen.getByTestId('action.interview.decline')).getByText('Decline').props.style,
      ).color,
    ).toBe(colors.destructiveOutlineText);
  });

  // Round 2 review (s33): no underline showed on the phone. A drawn 1-pt line under the words, not text decoration.
  // Review D35 (#9): an underlined link looked like a web form; Join Meeting is a real button with a video icon.
  it('Join Meeting is a button with a video icon', async () => {
    await show(interviewVirtual);
    const join = screen.getByTestId('action.interview.join');
    expect(join.props.accessibilityRole).toBe('button');
    expect(StyleSheet.flatten(join.props.style).minHeight).toBe(44);
  });

  // Client-eye review of e74ba69: "the first big button is Join Meeting, for an interview I haven't confirmed". The
  // website puts the answers first (Join is a link inside the details); the answers come first here too.
  it('the answers come before Join Meeting', async () => {
    await show(interviewVirtual);
    const order = screen
      .getAllByTestId(/^action\.interview\.(answers|join)$/)
      .map((n) => n.props.testID as string);
    expect(order).toEqual(['action.interview.answers', 'action.interview.join']);
  });

  it('every button has a spoken label', async () => {
    await show(interviewVirtual);
    expect(screen.getByLabelText('Accept interview')).toBeOnTheScreen();
    expect(screen.getByLabelText('Request reschedule')).toBeOnTheScreen();
    expect(screen.getByLabelText('Decline interview')).toBeOnTheScreen();
    expect(screen.getByLabelText('Join meeting')).toBeOnTheScreen();
  });

  it('Accept sends InterviewAccepted and tells the user "Response recorded successfully!"', async () => {
    const backend = setup(interviewVirtual);
    await show(interviewVirtual);
    await fireEvent.press(screen.getByTestId('action.interview.accept'));
    expect(await screen.findByText('Response recorded successfully!')).toBeOnTheScreen();
    expect(backend.bodies[0]).toEqual({ status: 'InterviewAccepted' });
  });

  it('Decline is held to confirm (client list 2026-12-18): a full hold sends InterviewDeclined, no dialog', async () => {
    const backend = setup(interviewVirtual);
    const confirm = confirmAlert('Decline');
    await show(interviewVirtual);
    await fireEvent(screen.getByTestId('action.interview.decline'), 'pressIn', { nativeEvent: {} });
    await waitFor(() => expect(backend.bodies[0]).toEqual({ status: 'InterviewDeclined' }), {
      timeout: HOLD_MS + 2000,
    });
    expect(confirm.alert).not.toHaveBeenCalled();
  });

  it('Decline: a tap only explains, and letting go early sends nothing', async () => {
    const backend = setup(interviewVirtual);
    await show(interviewVirtual);
    await fireEvent.press(screen.getByTestId('action.interview.decline'));
    expect(screen.getByText('Hold to decline')).toBeOnTheScreen();
    await fireEvent(screen.getByTestId('action.interview.decline'), 'pressIn', { nativeEvent: {} });
    await act(() => new Promise((r) => setTimeout(r, HOLD_MS / 3)));
    await fireEvent(screen.getByTestId('action.interview.decline'), 'pressOut', { nativeEvent: {} });
    await act(() => new Promise((r) => setTimeout(r, HOLD_MS)));
    expect(backend.bodies).toEqual([]);
  });

  it('Decline for screen readers asks first (D26): Cancel changes nothing, Decline sends InterviewDeclined', async () => {
    const backend = setup(interviewVirtual);
    const confirm = confirmAlert('Decline');
    await show(interviewVirtual);
    await fireEvent(screen.getByTestId('action.interview.decline'), 'accessibilityAction', {
      nativeEvent: { actionName: 'activate' },
    });
    expect(confirm.alert.mock.calls.at(-1)?.[0]).toBe('Decline this interview?');
    expect(backend.bodies).toEqual([]);
    expect(confirm.alert.mock.calls.at(-1)?.[2]?.find((b) => b.text === 'Cancel')?.style).toBe('cancel');
    confirm.press();
    await waitFor(() => expect(backend.bodies[0]).toEqual({ status: 'InterviewDeclined' }));
  });

  it('Accept turns into a progress bar while the answer is sent', async () => {
    const backend = setup(interviewVirtual);
    server.use(
      http.patch(`${API}/api/applications/:id`, async ({ request }) => {
        backend.bodies.push(await request.json());
        await delay(300);
        return HttpResponse.json({ ...interviewVirtual, status: 'InterviewAccepted' });
      }),
    );
    await show(interviewVirtual);
    await fireEvent.press(screen.getByTestId('action.interview.accept'));
    expect(await screen.findByTestId('action.interview.accept.progress.sweep')).toBeOnTheScreen();
    expect(await screen.findByTestId('action.interview.accept.success')).toBeOnTheScreen();
  });

  it('Request Reschedule opens a box; Submit Request is off until something is written, and sends the note', async () => {
    const backend = setup(interviewVirtual);
    await show(interviewVirtual);
    await fireEvent.press(screen.getByTestId('action.interview.reschedule'));
    expect(
      screen.getByPlaceholderText('Please provide your availability for rescheduling...'),
    ).toBeOnTheScreen();
    expect(screen.getByTestId('action.interview.reschedule.submit')).toBeDisabled();
    await fireEvent.changeText(screen.getByTestId('action.interview.note'), '   ');
    expect(screen.getByTestId('action.interview.reschedule.submit')).toBeDisabled();
    await fireEvent.changeText(screen.getByTestId('action.interview.note'), 'Friday after 3 pm');
    await fireEvent.press(screen.getByTestId('action.interview.reschedule.submit'));
    expect(await screen.findByText('Response recorded successfully!')).toBeOnTheScreen();
    expect(backend.bodies[0]).toEqual({
      status: 'RescheduleRequested',
      candidateResponseNote: 'Friday after 3 pm',
    });
  });

  it('Cancel closes the box and brings the three buttons back, keeping nothing sent', async () => {
    const backend = setup(interviewVirtual);
    await show(interviewVirtual);
    await fireEvent.press(screen.getByTestId('action.interview.reschedule'));
    await fireEvent.press(screen.getByTestId('action.interview.reschedule.cancel'));
    expect(screen.getByTestId('action.interview.accept')).toBeOnTheScreen();
    expect(backend.bodies).toEqual([]);
  });

  it('buttons are locked while a request runs (no double taps)', async () => {
    const backend = setup(interviewVirtual);
    server.use(
      http.patch(`${API}/api/applications/:id`, async ({ request }) => {
        backend.bodies.push(await request.json());
        await delay(300);
        return HttpResponse.json({ ...interviewVirtual, status: 'InterviewAccepted' });
      }),
    );
    await show(interviewVirtual);
    await fireEvent.press(screen.getByTestId('action.interview.accept'));
    await fireEvent.press(screen.getByTestId('action.interview.accept'));
    await waitFor(() => expect(screen.getByTestId('action.interview.decline')).toBeDisabled());
    await screen.findByText('Response recorded successfully!');
    expect(backend.bodies).toHaveLength(1);
  });

  it('a refusal shows "Failed to update status" with the server reason', async () => {
    setup({ ...interviewVirtual, status: 'InterviewDeclined' });
    await show(interviewVirtual);
    await fireEvent.press(screen.getByTestId('action.interview.accept'));
    expect(
      await screen.findByText(/^Failed to update status: Application status "InterviewDeclined" is final/),
    ).toBeOnTheScreen();
  });
});

describe('documents requested', () => {
  const chooseFiles = async () => fireEvent.press(screen.getByTestId('action.docs.files.pick.files'));
  const asset = (name: string, size = MB, mimeType = 'application/pdf') => ({
    uri: `file:///c/${name}`,
    name,
    size,
    mimeType,
  });

  it('shows the website text, the list of requested documents and the note', async () => {
    await show(documentsRequested);
    expect(screen.getByText('Document Request')).toBeOnTheScreen();
    expect(
      screen.getByText(
        'The hospital has requested the following documents to proceed with your application:',
      ),
    ).toBeOnTheScreen();
    expect(screen.getByText('Medical registration certificate')).toBeOnTheScreen();
    expect(screen.getByText('Experience letter')).toBeOnTheScreen();
    expect(screen.getByText('Identity proof')).toBeOnTheScreen();
    // The document icon is the list marker; a text bullet next to it would mark each item twice.
    expect(screen.queryByText(/•/)).not.toBeOnTheScreen();
    expect(
      screen.getByText('Note: Please upload clear scans. PDF or photo, up to 5 MB each.'),
    ).toBeOnTheScreen();
    expect(screen.getByText('No files selected')).toBeOnTheScreen();
    expect(screen.queryByTestId('action.docs.upload')).not.toBeOnTheScreen();
  });

  it('"Additional Docs Required" shows the same card', async () => {
    await show({ ...documentsRequested, status: 'AdditionalDocumentsRequired' });
    expect(screen.getByText('Document Request')).toBeOnTheScreen();
  });

  it('chosen files are listed with "n file(s) selected" and the Upload Documents button appears', async () => {
    await show(documentsRequested);
    pickDoc.mockResolvedValueOnce({
      canceled: false,
      assets: [asset('id.pdf'), asset('letter.pdf', 2 * MB)],
    } as never);
    await chooseFiles();
    expect(await screen.findByText('2 file(s) selected')).toBeOnTheScreen();
    expect(screen.getByText('id.pdf')).toBeOnTheScreen();
    expect(screen.getByTestId('action.docs.upload')).toBeEnabled();
  });

  it('a second pick adds to the first, the same file twice is kept once', async () => {
    await show(documentsRequested);
    pickDoc.mockResolvedValueOnce({ canceled: false, assets: [asset('a.pdf')] } as never);
    await chooseFiles();
    await screen.findByText('1 file(s) selected');
    pickDoc.mockResolvedValueOnce({ canceled: false, assets: [asset('a.pdf'), asset('b.pdf')] } as never);
    await chooseFiles();
    expect(await screen.findByText('2 file(s) selected')).toBeOnTheScreen();
  });

  it('a file over 5 MB is refused with the website message and the earlier files stay', async () => {
    await show(documentsRequested);
    pickDoc.mockResolvedValueOnce({ canceled: false, assets: [asset('ok.pdf')] } as never);
    await chooseFiles();
    await screen.findByText('1 file(s) selected');
    pickDoc.mockResolvedValueOnce({ canceled: false, assets: [asset('big.pdf', 5 * MB + 1)] } as never);
    await chooseFiles();
    expect(await screen.findByTestId('action.docs.files.error')).toHaveTextContent(
      '"big.pdf" exceeds 5MB. Please use a smaller file.',
    );
    expect(screen.getByText('1 file(s) selected')).toBeOnTheScreen();
  });

  it('a Word file is refused, because the server only takes PDF and pictures', async () => {
    await show(documentsRequested);
    pickDoc.mockResolvedValueOnce({
      canceled: false,
      assets: [
        asset('letter.docx', MB, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'),
      ],
    } as never);
    await chooseFiles();
    expect(await screen.findByTestId('action.docs.files.error')).toHaveTextContent(
      /"letter.docx" is not a PDF or image/,
    );
  });

  it('Remove drops one file', async () => {
    await show(documentsRequested);
    pickDoc.mockResolvedValueOnce({ canceled: false, assets: [asset('a.pdf'), asset('b.pdf')] } as never);
    await chooseFiles();
    await screen.findByText('2 file(s) selected');
    await fireEvent.press(screen.getByTestId('action.docs.files.remove.0'));
    expect(screen.getByText('1 file(s) selected')).toBeOnTheScreen();
    expect(screen.queryByText('a.pdf')).not.toBeOnTheScreen();
  });

  it('photos from the gallery are added the same way', async () => {
    await show(documentsRequested);
    gallery.mockResolvedValueOnce({
      canceled: false,
      assets: [
        {
          uri: 'file:///c/IMG_1.jpg',
          fileName: 'IMG_1.jpg',
          fileSize: MB,
          mimeType: 'image/jpeg',
          width: 1,
          height: 1,
        },
      ],
    } as never);
    await fireEvent.press(screen.getByTestId('action.docs.files.pick.gallery'));
    expect(await screen.findByText('IMG_1.jpg')).toBeOnTheScreen();
  });

  it('a photo from the camera is added after the permission is given', async () => {
    await show(documentsRequested);
    askCamera.mockResolvedValueOnce({ granted: true, canAskAgain: true, status: 'granted' } as never);
    camera.mockResolvedValueOnce({
      canceled: false,
      assets: [
        {
          uri: 'file:///c/cam.jpg',
          fileName: 'cam.jpg',
          fileSize: MB,
          mimeType: 'image/jpeg',
          width: 1,
          height: 1,
        },
      ],
    } as never);
    await fireEvent.press(screen.getByTestId('action.docs.files.pick.camera'));
    expect(await screen.findByText('cam.jpg')).toBeOnTheScreen();
  });

  it('camera permission refused for good: says so and offers the phone settings', async () => {
    await show(documentsRequested);
    askCamera.mockResolvedValueOnce({ granted: false, canAskAgain: false, status: 'denied' } as never);
    const settings = jest.spyOn(Linking, 'openSettings').mockResolvedValueOnce(undefined);
    await fireEvent.press(screen.getByTestId('action.docs.files.pick.camera'));
    expect(
      await screen.findByText(
        'Camera access is turned off for ApronHanger. You can turn it on in your phone settings.',
      ),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('action.docs.settings'));
    expect(settings).toHaveBeenCalledTimes(1);
    expect(camera).not.toHaveBeenCalled();
  });

  it('camera permission refused this time: asks the user to allow it, no settings button', async () => {
    await show(documentsRequested);
    askCamera.mockResolvedValueOnce({ granted: false, canAskAgain: true, status: 'denied' } as never);
    await fireEvent.press(screen.getByTestId('action.docs.files.pick.camera'));
    expect(await screen.findByText('Allow camera access to take a photo of a document.')).toBeOnTheScreen();
    expect(screen.queryByTestId('action.docs.settings')).not.toBeOnTheScreen();
  });

  it('Upload Documents sends the files, says "Documents uploaded successfully!" and empties the box', async () => {
    const backend = setup(documentsRequested);
    await show(documentsRequested);
    pickDoc.mockResolvedValueOnce({ canceled: false, assets: [asset('a.pdf'), asset('b.pdf')] } as never);
    await chooseFiles();
    await screen.findByText('2 file(s) selected');
    await fireEvent.press(screen.getByTestId('action.docs.upload'));
    expect(await screen.findByText('Documents uploaded successfully!')).toBeOnTheScreen();
    expect(backend.forms[0]).toEqual(['documents']);
    await waitFor(() => expect(screen.getByText('No files selected')).toBeOnTheScreen());
  });

  it('a failed upload keeps the files, shows the reason and Try again sends them again', async () => {
    setup(documentsRequested);
    let calls = 0;
    server.use(
      http.post(`${API}/api/applications/:id/documents`, () =>
        ++calls === 1
          ? HttpResponse.json(
              { error: 'Invalid file type: text/plain. Only PDF, JPEG, PNG, and WebP are allowed.' },
              { status: 400 },
            )
          : HttpResponse.json([{ id: 'd', name: 'a.pdf', url: 'https://example.org/a.pdf' }], {
              status: 201,
            }),
      ),
    );
    await show(documentsRequested);
    pickDoc.mockResolvedValueOnce({ canceled: false, assets: [asset('a.pdf')] } as never);
    await chooseFiles();
    await screen.findByText('1 file(s) selected');
    await fireEvent.press(screen.getByTestId('action.docs.upload'));
    expect(await screen.findByTestId('action.docs.files.upload.error')).toHaveTextContent(
      /Invalid file type: text\/plain\./,
    );
    expect(screen.getByText('a.pdf')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('action.docs.files.retry'));
    expect(await screen.findByText('Documents uploaded successfully!')).toBeOnTheScreen();
    expect(calls).toBe(2);
  });

  it('Cancel stops a running upload and keeps the files', async () => {
    setup(documentsRequested);
    server.use(
      http.post(`${API}/api/applications/:id/documents`, async () => {
        await delay(500);
        return HttpResponse.json([], { status: 201 });
      }),
    );
    await show(documentsRequested);
    pickDoc.mockResolvedValueOnce({ canceled: false, assets: [asset('a.pdf')] } as never);
    await chooseFiles();
    await screen.findByText('1 file(s) selected');
    await fireEvent.press(screen.getByTestId('action.docs.upload'));
    await screen.findByTestId('action.docs.files.progress');
    await fireEvent.press(screen.getByTestId('action.docs.files.cancel'));
    await waitFor(() => expect(screen.queryByTestId('action.docs.files.progress')).not.toBeOnTheScreen());
    expect(screen.getByText('a.pdf')).toBeOnTheScreen();
    expect(screen.queryByText('Documents uploaded successfully!')).not.toBeOnTheScreen();
  });
});

describe('documents submitted', () => {
  it('says they are under review, and lists what was sent with a way to open each', async () => {
    await show(documentsUploaded);
    expect(screen.getByText('Documents Submitted')).toBeOnTheScreen();
    expect(
      screen.getByText(
        "Your documents have been submitted and are under review by the hospital. You'll be notified once they are approved or if additional documents are required.",
      ),
    ).toBeOnTheScreen();
    expect(screen.getByText('Degree certificate')).toBeOnTheScreen();
  });

  it('a PDF opens in the in-app PDF viewer, titled with its name (client review 2026-12-18: not in Chrome)', async () => {
    await show(documentsUploaded);
    await fireEvent.press(screen.getByTestId('action.submitted.open.0'));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/pdf-viewer',
      params: { url: 'https://example.org/docs/degree-seed.pdf', title: 'Degree certificate' },
    });
    expect(browser).not.toHaveBeenCalled();
  });

  it('a photo or Word file keeps opening in the in-app browser (the viewer reads PDFs only)', async () => {
    const [doc] = documentsUploaded.applicationDocuments;
    await show({
      ...documentsUploaded,
      applicationDocuments: [{ ...doc!, url: 'https://example.org/docs/degree.jpg', mime: 'image/jpeg' }],
    });
    await fireEvent.press(screen.getByTestId('action.submitted.open.0'));
    expect(browser).toHaveBeenCalledWith('https://example.org/docs/degree.jpg');
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('a document with a link that is not a web link is not openable', async () => {
    await show({
      ...documentsUploaded,
      applicationDocuments: [{ id: 'x', name: 'Odd', url: 'javascript:alert(1)' }],
    });
    await fireEvent.press(screen.getByTestId('action.submitted.open.0'));
    expect(browser).not.toHaveBeenCalled();
    expect(mockPush).not.toHaveBeenCalled();
    expect(await screen.findByText("This link can't be opened.")).toBeOnTheScreen();
  });
});

describe('offer', () => {
  it('shows the congratulation, and the buttons', async () => {
    await show(offerSent);
    expect(screen.getByText('Offer Letter Received')).toBeOnTheScreen();
    expect(screen.getByText('Congratulations! The hospital has sent you an offer letter.')).toBeOnTheScreen();
    expect(screen.getByLabelText('View offer letter')).toBeOnTheScreen();
    expect(screen.getByLabelText('Download or share offer letter')).toBeOnTheScreen();
    expect(screen.getByLabelText('Accept offer')).toBeOnTheScreen();
    expect(screen.getByLabelText('Reject offer')).toBeOnTheScreen();
  });

  it('View Offer Letter opens the letter itself in the in-app PDF viewer (the website opens its home page)', async () => {
    await show(offerSent);
    await fireEvent.press(screen.getByTestId('action.offer.view'));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/pdf-viewer',
      params: { url: 'https://example.org/offer-letter-seed.pdf', title: 'Offer letter' },
    });
    expect(browser).not.toHaveBeenCalled();
  });

  it('without a letter link there are no view or share buttons, but the answers stay', async () => {
    await show({ ...offerSent, offerLetterUrl: null });
    expect(screen.queryByTestId('action.offer.view')).not.toBeOnTheScreen();
    expect(screen.queryByTestId('action.offer.share')).not.toBeOnTheScreen();
    expect(screen.getByTestId('action.offer.accept')).toBeOnTheScreen();
  });

  it('R3 #9: while the letter downloads, View and Share are disabled and busy, and a second tap starts nothing more', async () => {
    const { File } = jest.requireMock('expo-file-system') as { File: { downloadFileAsync: jest.Mock } };
    let finish: () => void = () => {};
    jest.mocked(Sharing.isAvailableAsync).mockResolvedValue(true);
    File.downloadFileAsync.mockImplementationOnce(
      () =>
        new Promise(
          (resolve) => (finish = () => resolve({ uri: 'file:///cache/offer.pdf', delete: jest.fn() })),
        ),
    );
    await show(offerSent);
    const shareButton = screen.getByTestId('action.offer.share');
    await fireEvent.press(shareButton);
    await fireEvent.press(shareButton);
    await fireEvent.press(screen.getByTestId('action.offer.view'));
    expect(File.downloadFileAsync).toHaveBeenCalledTimes(1);
    expect(mockPush).not.toHaveBeenCalled();
    expect(screen.getByTestId('action.offer.share')).toBeDisabled();
    expect(screen.getByTestId('action.offer.share').props.accessibilityState).toMatchObject({ busy: true });
    expect(screen.getByTestId('action.offer.view')).toBeDisabled();
    // Client point 6: the app's dot loader, not the system spinner.
    expect(screen.getByTestId('action.offer.share.loader')).toBeOnTheScreen();
    await act(async () => finish());
    await waitFor(() => expect(screen.getByTestId('action.offer.view')).toBeEnabled());
    expect(screen.getByTestId('action.offer.share')).toBeEnabled();
  });

  it('a letter link that is not a web link cannot be opened or shared', async () => {
    await show({ ...offerSent, offerLetterUrl: 'file:///etc/passwd' });
    await fireEvent.press(screen.getByTestId('action.offer.view'));
    expect(mockPush).not.toHaveBeenCalled();
    expect(browser).not.toHaveBeenCalled();
    expect(await screen.findByText("This link can't be opened.")).toBeOnTheScreen();
  });

  it('Download or share hands the letter to the share sheet, and says so if it fails', async () => {
    const { File } = jest.requireMock('expo-file-system') as { File: { downloadFileAsync: jest.Mock } };
    File.downloadFileAsync.mockResolvedValueOnce({ uri: 'file:///cache/offer.pdf', delete: jest.fn() });
    jest.mocked(Sharing.isAvailableAsync).mockResolvedValue(true);
    share.mockResolvedValueOnce(undefined);
    await show(offerSent);
    await fireEvent.press(screen.getByTestId('action.offer.share'));
    await waitFor(() => expect(share).toHaveBeenCalledWith('file:///cache/offer.pdf', expect.anything()));

    File.downloadFileAsync.mockRejectedValueOnce(new Error('404'));
    await fireEvent.press(screen.getByTestId('action.offer.share'));
    expect(
      await screen.findByText('Could not download the offer letter. Please try again.'),
    ).toBeOnTheScreen();
  });

  it('Accept Offer sends OfferAccepted straight away (the website has no confirm for it)', async () => {
    const backend = setup(offerSent);
    await show(offerSent);
    await fireEvent.press(screen.getByTestId('action.offer.accept'));
    expect(await screen.findByText('Response recorded successfully!')).toBeOnTheScreen();
    expect(backend.bodies[0]).toEqual({ status: 'OfferAccepted' });
  });

  it('Reject Offer is held to confirm: a full hold sends OfferRejected, a tap only explains', async () => {
    const backend = setup(offerSent);
    await show(offerSent);
    await fireEvent.press(screen.getByTestId('action.offer.reject'));
    expect(screen.getByText('Hold to reject')).toBeOnTheScreen();
    expect(backend.bodies).toEqual([]);
    await fireEvent(screen.getByTestId('action.offer.reject'), 'pressIn', { nativeEvent: {} });
    await waitFor(() => expect(backend.bodies[0]).toEqual({ status: 'OfferRejected' }), {
      timeout: HOLD_MS + 2000,
    });
  });

  it('Accept Offer turns into a progress bar, then a check', async () => {
    const backend = setup(offerSent);
    server.use(
      http.patch(`${API}/api/applications/:id`, async ({ request }) => {
        backend.bodies.push(await request.json());
        await delay(300);
        return HttpResponse.json({ ...offerSent, status: 'OfferAccepted' });
      }),
    );
    await show(offerSent);
    await fireEvent.press(screen.getByTestId('action.offer.accept'));
    expect(await screen.findByTestId('action.offer.accept.progress.sweep')).toBeOnTheScreen();
    expect(await screen.findByTestId('action.offer.accept.success')).toBeOnTheScreen();
  });

  it('Reject Offer for screen readers asks first (D26): Cancel changes nothing, Reject sends OfferRejected', async () => {
    const backend = setup(offerSent);
    const confirm = confirmAlert('Reject offer');
    await show(offerSent);
    await fireEvent(screen.getByTestId('action.offer.reject'), 'accessibilityAction', {
      nativeEvent: { actionName: 'activate' },
    });
    expect(confirm.alert.mock.calls.at(-1)?.[0]).toBe('Reject this offer?');
    expect(backend.bodies).toEqual([]);
    confirm.press();
    await waitFor(() => expect(backend.bodies[0]).toEqual({ status: 'OfferRejected' }));
  });
});

describe('joining', () => {
  it('shows the joining date in the website sentence', async () => {
    await show(joiningConfirmed);
    expect(screen.getByText('Joining Date')).toBeOnTheScreen();
    expect(screen.getByTestId('action.joining.text')).toHaveTextContent('Your joining date is 26 Nov 2026.');
  });

  it('shows the hospital note for the first day when there is one', async () => {
    await show(joiningConfirmed);
    expect(screen.getByText('Report to HR at 9 am with your original certificates.')).toBeOnTheScreen();
  });

  it('is a plain card with no buttons', async () => {
    await show(joiningConfirmed);
    expect(within(screen.getByTestId('action.card')).queryAllByRole('button')).toHaveLength(0);
  });
});
