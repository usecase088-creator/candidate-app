import { openPdf } from '../openPdf';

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
