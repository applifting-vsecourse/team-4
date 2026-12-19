import { expectBrandG } from '@/testing/email-brand-g';
import * as React from 'react';
import { renderMarkup } from './render-markup';
import { VERIFY_EMAIL_SUBJECT, VerifyEmail } from './verify-email';

const URL = 'http://api.test/api/auth/verify-email?token=abc';

const render = (): Promise<string> =>
  renderMarkup(React.createElement(VerifyEmail, { url: URL }));

const text = (html: string): string =>
  html.replace(/<[^>]+>/g, ' ').replace(/[\s\u00a0]+/g, ' ');

describe('VerifyEmail', () => {
  it('is styled in brand G with the akc.io icon next to the wordmark', async () => {
    const html = await render();
    expectBrandG(html);
    expect(html).toMatch(/<img[^>]+src="cid:akcio-logo"[^>]*>[\s\S]*akc\.io/);
  });

  it('asks in Czech to verify the address, with the link as the one button', async () => {
    const html = await render();
    const out = text(html);

    expect(html).toContain('lang="cs"');
    expect(out).toContain('Ověřte svůj e-mail');
    expect(out).toContain('Ověřit e-mail');
    expect(out).toContain('nezakládali');
    expect(out).not.toMatch(/Verify|Welcome|email address/);
    const button = html.match(/<a[^>]+>/g)?.find((tag) => tag.includes(URL));
    expect(button).toBeDefined();
  });

  it('has a Czech subject', () => {
    expect(VERIFY_EMAIL_SUBJECT).toBe('Ověřte svůj e-mail v akc.io');
  });
});
