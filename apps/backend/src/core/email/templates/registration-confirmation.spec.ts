import { expectBrandG } from '@/testing/email-brand-g';
import * as React from 'react';
import {
  ConfirmationPayment,
  ConfirmationTerm,
  RegistrationConfirmation,
} from './registration-confirmation';
import { renderMarkup } from './render-markup';

const confirmed: ConfirmationTerm = {
  label: '1. turnus',
  startDate: '2026-07-06',
  endDate: '2026-07-12',
  priceMinor: 450_000,
  status: 'confirmed',
};
const waitlisted: ConfirmationTerm = {
  label: '2. turnus',
  startDate: '2026-07-13',
  endDate: '2026-07-19',
  priceMinor: 390_050,
  status: 'waitlisted',
};
const pending: ConfirmationTerm = {
  label: '3. turnus',
  startDate: '2026-07-20',
  endDate: '2026-07-26',
  priceMinor: 410_000,
  status: 'pending',
};
const payment: ConfirmationPayment = {
  amountMinor: 450_000,
  variableSymbol: '2610190042',
  account: { prefix: '19', number: '2501234567', bankCode: '2010' },
  // 1 Nov 2026 23:30 UTC is already 2 Nov in Prague.
  reminderAt: new Date('2026-11-01T23:30:00Z'),
};

const SIGN_IN_URL = 'http://app.test/my-registrations/verify?token=abc';
const PAY_URL = 'http://app.test/platba/tok';

/** As sent: a registration owing money has payment details and a pay link. */
const render = (
  terms: ConfirmationTerm[],
  paying: ConfirmationPayment | null,
): Promise<string> =>
  renderMarkup(
    React.createElement(RegistrationConfirmation, {
      eventName: 'Letní tábor Jizerky',
      terms,
      selectedPriceMinor: terms.reduce((sum, t) => sum + t.priceMinor, 0),
      payment: paying,
      url: SIGN_IN_URL,
      payUrl: paying ? PAY_URL : null,
    }),
  );

/** The `href` of the primary (filled green) button. */
const primaryHref = (html: string): string | undefined =>
  (html.match(/<a[^>]+>/g) ?? [])
    .find((tag) => /background-color:(#185b37|rgb\(24,\s?91,\s?55\))/.test(tag))
    ?.match(/href="([^"]+)"/)?.[1];

// Entities and non-breaking spaces made readable for plain-text assertions.
const text = (html: string): string =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&quot;|&#x27;/g, "'")
    // The button pads its label with hair spaces for Outlook.
    .replace(/&#820[23];/g, '')
    .replace(/[\s\u00a0]+/g, ' ');

describe('RegistrationConfirmation', () => {
  it('is styled in brand G', async () => {
    expectBrandG(await render([confirmed, waitlisted, pending], payment));
  });

  it('shows waiting terms without a debt or payment instructions (S3-01)', async () => {
    const out = text(await render([pending], null));

    expect(out).toContain('Čeká na rozhodnutí organizátora');
    expect(out).toContain('Předběžná cena vybraných termínů 4 100 Kč');
    expect(out).toContain(
      'Zatím nic neplaťte. O čekajících termínech rozhodne organizátor; platit budete jen za potvrzené termíny.',
    );
    // Said once, in the next step, not again in the opening or below the terms.
    expect(out.match(/rozhodne organizátor/g)).toHaveLength(1);
    expect(out).not.toContain('Cena potvrzených termínů');
    expect(out).not.toContain('Zbývá zaplatit');
    expect(out).not.toContain('Platební údaje');
    expect(out).not.toContain('Zaplaťte');
    expect(out).not.toContain('K úhradě');
  });

  it('does not present a received registration as a confirmed participation', async () => {
    const out = text(await render([confirmed, pending], payment));

    expect(out).toContain(
      'Vaši přihlášku jsme přijali. O čekajících termínech rozhodne organizátor.',
    );
    expect(out).toContain('Zaplaťte prosím 4 500 Kč za potvrzené termíny.');
    // The state of each term is listed once, in the terms.
    expect(out.match(/Potvrzeno/g)).toHaveLength(1);
    expect(out.match(/Čeká na rozhodnutí organizátora/g)).toHaveLength(1);
  });

  it('opens a debt with the amount and a payment button, the registrations as a secondary link', async () => {
    const html = await render([confirmed, waitlisted], payment);
    const out = text(html);

    expect(out).toContain('Zaplaťte prosím 4 500 Kč za potvrzené termíny.');
    expect(primaryHref(html)).toBe(PAY_URL);
    // The amount, the button and the transfer details form one step above the terms.
    expect(out).toMatch(
      /Zaplaťte prosím 4 500 Kč za potvrzené termíny\. Otevřít platbu Číslo účtu 19-2501234567\/2010 Variabilní symbol 2610190042/,
    );
    expect(out.indexOf('Číslo účtu')).toBeLessThan(out.indexOf('Termíny'));
    expect(html.indexOf('Otevřít platbu')).toBeLessThan(
      html.lastIndexOf(PAY_URL),
    );
    expect(out).toContain(`Odkaz na platbu: ${PAY_URL}`);
    expect(html).toContain(`href="${SIGN_IN_URL}"`);
    expect(out).toContain('Své přihlášky najdete v akc.io');
    expect(out).toContain('platí 15 minut');
  });

  it('opens the registrations, never a payment, when nothing is owed', async () => {
    const html = await render([pending], null);

    expect(primaryHref(html)).toBe(SIGN_IN_URL);
    expect(text(html)).toContain('Moje přihlášky');
    expect(html).not.toContain('Otevřít platbu');
    expect(html).not.toContain(PAY_URL);
  });

  it('asks for nothing when the confirmed participation is free', async () => {
    const out = text(await render([{ ...confirmed, priceMinor: 0 }], null));

    expect(out).toContain('Nemusíte nic dělat. Potvrzená účast je zdarma.');
    expect(out).not.toContain('Zaplaťte');
  });

  it('shows a mixed result with each term status and no repeated term prices', async () => {
    const out = text(await render([confirmed, waitlisted], payment));

    expect(out).toContain('Přihláška přijata');
    expect(out).toContain('Letní tábor Jizerky');
    expect(out).toContain('Vaši přihlášku jsme přijali.');
    expect(out).toContain('1. turnus');
    expect(out).toContain('6. 7. – 12. 7. 2026');
    expect(out).toContain('Potvrzeno');
    expect(out).toContain('Náhradník');
    // The amount is the next step's own; nothing is paid yet, so no rows repeat it.
    expect(out.match(/4 500 Kč/g)).toHaveLength(1);
    expect(out).not.toContain('Cena potvrzených termínů');
    expect(out).not.toContain('Zaplaceno');
    expect(out).not.toContain('Zbývá zaplatit');
    expect(out).not.toContain('Cena celkem');
    expect(out).not.toContain('8 400,50 Kč');
    expect(out).not.toContain('3 900,50 Kč');
    expect(out).not.toContain('Platební údaje najdete');
  });

  it('gives the stored account, symbol and the reminder date in Prague', async () => {
    const out = text(await render([confirmed], payment));

    expect(out).toContain(
      'Datum připomenutí platby 2. 11. 2026 (Europe/Prague)',
    );
    expect(out).toContain('19-2501234567/2010');
    expect(out).toContain('2610190042');
    expect(out).not.toContain('Splatnost');
    expect(out).not.toContain('Nyní není co hradit');
  });

  it('says nothing is due when there is no obligation, without a request to pay', async () => {
    const out = text(await render([waitlisted], null));

    expect(out).toContain('Náhradník');
    expect(out).toContain('Předběžná cena vybraných termínů 3 900,50 Kč');
    expect(out).toContain('Zatím nic neplaťte');
    expect(out).not.toContain('Zbývá zaplatit');
    expect(out).not.toContain('Platební údaje');
    expect(out).not.toContain('K úhradě');
    expect(out).not.toContain('připomenutí');
    expect(out).not.toContain('Potvrzeno');
  });

  it('says the participation is cancelled when every term is released', async () => {
    const out = text(await render([], null));

    expect(out).toContain('Účast je zrušená. Nemusíte nic dělat.');
    expect(out).not.toContain('Předběžná cena');
    expect(out).not.toContain('Zbývá zaplatit');
  });

  it('links the button to the magic link and states how long it lasts', async () => {
    const html = await render([pending], null);

    expect(html).toContain(
      'href="http://app.test/my-registrations/verify?token=abc"',
    );
    expect(text(html)).toContain('Moje přihlášky');
    expect(text(html)).toContain('platí 15 minut');
  });

  it('opens with the akc.io icon next to the wordmark', async () => {
    const out = await render([confirmed], payment);
    expect(out).toMatch(/<img[^>]+src="cid:akcio-logo"[^>]*>[\s\S]*akc\.io/);
  });

  it('leaves no unfilled placeholders', async () => {
    const out = await render([confirmed, waitlisted], payment);
    expect(out).not.toMatch(/\{\{|undefined|null|NaN/);
  });
});
