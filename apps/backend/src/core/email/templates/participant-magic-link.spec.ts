import { expectBrandG } from '@/testing/email-brand-g';
import * as React from 'react';
import { ParticipantMagicLink } from './participant-magic-link';
import { renderMarkup } from './render-markup';

describe('ParticipantMagicLink', () => {
  it('is styled in brand G', async () => {
    expectBrandG(
      await renderMarkup(
        React.createElement(ParticipantMagicLink, {
          url: 'http://app.test/my-registrations/verify?token=abc',
        }),
      ),
    );
  });

  it('opens with the akc.io icon, carried inline, next to the wordmark', async () => {
    const out = await renderMarkup(
      React.createElement(ParticipantMagicLink, {
        url: 'http://app.test/my-registrations/verify?token=abc',
      }),
    );
    expect(out).toMatch(/<img[^>]+src="cid:akcio-logo"[^>]*>[\s\S]*akc\.io/);
  });

  it('links the one button to the sign-in link and states its validity', async () => {
    const html = await renderMarkup(
      React.createElement(ParticipantMagicLink, {
        url: 'http://app.test/my-registrations/verify?token=abc',
      }),
    );

    expect(html).toContain(
      'href="http://app.test/my-registrations/verify?token=abc"',
    );
    expect(html).toContain('Zobrazit moje přihlášky');
    expect(html).toContain('Odkaz platí 15 minut a jde použít jen jednou.');
  });
});
