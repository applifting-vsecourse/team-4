import { expectBrandG } from '@/testing/email-brand-g';
import * as React from 'react';
import { renderMarkup } from './render-markup';
import { ResetPassword } from './reset-password';

describe('ResetPassword', () => {
  const url = 'http://app.test/reset-password?token=abc';

  it('is styled in brand G', async () => {
    expectBrandG(
      await renderMarkup(React.createElement(ResetPassword, { url })),
    );
  });

  it('is in Czech and keeps the link', async () => {
    const out = await renderMarkup(React.createElement(ResetPassword, { url }));
    expect(out).toContain('Nastavit nové heslo');
    expect(out).toContain(url);
    expect(out).toMatch(/<img[^>]+src="cid:akcio-logo"/);
  });
});
