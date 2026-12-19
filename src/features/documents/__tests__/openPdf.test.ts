import { isPdfDocument, openPdf } from '../openPdf';

describe('openPdf (the in-app PDF viewer route)', () => {
  it('pushes the viewer with the link and the title', () => {
    const push = jest.fn();
    expect(openPdf(push, 'https://res.example/offer.pdf', 'Offer letter')).toEqual({ ok: true });
    expect(push).toHaveBeenCalledWith({
      pathname: '/pdf-viewer',
      params: { url: 'https://res.example/offer.pdf', title: 'Offer letter' },
    });
  });

  it('refuses anything that is not a web link, without navigating', () => {
    const push = jest.fn();
    for (const bad of ['javascript:alert(1)', 'file:///etc/passwd', 'intent://x#Intent;end', '']) {
      expect(openPdf(push, bad, 'Doc')).toEqual({ ok: false, reason: 'invalid-link' });
    }
    expect(push).not.toHaveBeenCalled();
  });
});

describe('isPdfDocument (which uploaded files open in the viewer)', () => {
  it('trusts the stored type when there is one', () => {
    expect(isPdfDocument({ url: 'https://res.example/a', mime: 'application/pdf' })).toBe(true);
    expect(isPdfDocument({ url: 'https://res.example/a.pdf', mime: 'image/jpeg' })).toBe(false);
  });

  it('without a stored type, goes by the link ending in .pdf (query and case ignored)', () => {
    expect(isPdfDocument({ url: 'https://res.example/raw/upload/v1/degree.PDF?x=1' })).toBe(true);
    expect(isPdfDocument({ url: 'https://res.example/photo.jpg', mime: null })).toBe(false);
    expect(isPdfDocument({ url: 'https://res.example/letter.docx' })).toBe(false);
    expect(isPdfDocument({ url: 'not a link .pdf' })).toBe(false);
  });
});
