import {
  ParticipantUpdatePayload,
  ParticipantUpdateReason,
  UpdateTerm,
} from '@/modules/registrations/domain/participant-update';
import { expectBrandG } from '@/testing/email-brand-g';
import * as React from 'react';
import { ParticipantUpdate } from './participant-update';
import {
  asksForPayment,
  participantUpdateSubject,
} from './participant-update-copy';
import { renderMarkup } from './render-markup';

const confirmed: UpdateTerm = {
  label: '1. turnus',
  startDate: '2027-07-04',
  endDate: '2027-07-11',
  status: 'confirmed',
};
const waitlisted: UpdateTerm = {
  label: '2. turnus',
  startDate: '2027-07-11',
  endDate: '2027-07-18',
  status: 'waitlisted',
};
const pending: UpdateTerm = {
  label: '3. turnus',
  startDate: '2027-07-18',
  endDate: '2027-07-25',
  status: 'pending',
};

const update = (
  overrides: Partial<ParticipantUpdatePayload> = {},
  payment: Partial<ParticipantUpdatePayload['payment']> = {},
): ParticipantUpdatePayload => ({
  reason: 'evaluation',
  eventName: 'Letní tábor Lipnice 2027',
  selectedPriceMinor: 900_000,
  organizer: {
    name: 'Spolek Lipnice',
    email: 'tabor@example.cz',
    phone: '+420 603 214 587',
  },
  terms: [confirmed, waitlisted],
  proposedTerms: null,
  changes: [],
  hasMagicLink: true,
  payment: {
    recorded: null,
    receivedMinor: 0,
    balanceMinor: 300_000,
    bank: {
      prefix: null,
      number: '2301234567',
      bankCode: '2010',
      variableSymbol: '2027014',
      reminderAt: '2027-06-14T22:00:00.000Z',
    },
    ...payment,
  },
  ...overrides,
});

const PAY_URL = 'http://app.test/platba/tok';
const SIGN_IN_URL = 'http://app.test/my-registrations/verify?token=abc';

const render = (value: ParticipantUpdatePayload): Promise<string> =>
  renderMarkup(
    React.createElement(ParticipantUpdate, {
      update: value,
      url: SIGN_IN_URL,
      payUrl: PAY_URL,
    }),
  );

const text = (html: string): string =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&quot;|&#x27;/g, "'")
    // The button pads its label with hair spaces for Outlook.
    .replace(/&#820[23];/g, '')
    .replace(/[\s\u00a0]+/g, ' ');

/** The `href` of the primary (filled green) button. */
const primaryHref = (html: string): string | undefined =>
  (html.match(/<a[^>]+>/g) ?? [])
    .find((tag) => /background-color:(#185b37|rgb\(24,\s?91,\s?55\))/.test(tag))
    ?.match(/href="([^"]+)"/)?.[1];

const requestChange = {
  label: 'Doprava tam',
  original: 'Vlastní doprava',
  proposed: 'Společná doprava',
};

describe('ParticipantUpdate', () => {
  it('is styled in brand G and declares a light-only colour scheme', async () => {
    const html = await render(update());
    expectBrandG(html);
    expect(html).toContain('<meta name="color-scheme" content="light"/>');
  });

  it('opens a debt with the amount and a payment button before the QR code and the written link', async () => {
    const html = await render(update());
    const out = text(html);

    expect(out).toContain('Výsledek vyhodnocení');
    // The state of each term is listed once, in the terms.
    expect(out.match(/Potvrzeno/g)).toHaveLength(1);
    expect(out.match(/Náhradník/g)).toHaveLength(1);
    expect(out).toContain('Zaplaťte prosím 3 000 Kč za potvrzené termíny.');
    expect(primaryHref(html)).toBe(PAY_URL);
    expect(out).toContain('Otevřít platbu');
    const button = html.indexOf('Otevřít platbu');
    // React also preloads the image in the head, so the `<img>` itself is compared.
    expect(button).toBeLessThan(html.search(/<img[^>]+cid:akcio-payment-qr/));
    expect(button).toBeLessThan(html.lastIndexOf(PAY_URL));
    expect(out.indexOf('Zaplaťte prosím')).toBeLessThan(
      out.indexOf('Vaše termíny'),
    );

    // The transfer details follow the button in the same step; nothing is
    // paid yet, so no amount rows repeat the amount.
    expect(out).toContain(
      'Otevřít platbu Číslo účtu 2301234567/2010 Variabilní symbol 2027014 Datum připomenutí platby',
    );
    expect(out.match(/3 000 Kč/g)).toHaveLength(1);
    expect(out).not.toContain('Zaplaceno');
    expect(out).not.toContain('Zbývá zaplatit');
    expect(out).not.toContain('9 000 Kč');
    // The code is an attached image: inline SVG is stripped by mail clients.
    expect(html).toMatch(/<img[^>]+src="cid:akcio-payment-qr"[^>]*>/);
    expect(html).toContain('alt="QR kód pro platbu"');
    expect(html).not.toContain('<svg');
    // The registration stays reachable as a secondary link, with the sign-in note.
    expect(html).toContain(`href="${SIGN_IN_URL}"`);
    expect(out).toContain('Přihlašovací odkaz platí 15 minut');
    expect(out).not.toMatch(/undefined|null|\{\{/);
    expect(asksForPayment(update())).toBe(true);
  });

  it.each<[string, ParticipantUpdatePayload]>([
    ['waitlisted only', update({ terms: [waitlisted] }, { balanceMinor: 0 })],
    ['pending only', update({ terms: [pending] }, { balanceMinor: 0 })],
    [
      'free',
      update(
        { terms: [confirmed], selectedPriceMinor: 0 },
        { balanceMinor: 0, bank: null },
      ),
    ],
    [
      'paid',
      update(
        { reason: 'requestApproved', terms: [confirmed] },
        { receivedMinor: 300_000, balanceMinor: 0 },
      ),
    ],
    [
      'overpaid',
      update(
        { reason: 'organizerChange', terms: [confirmed] },
        { receivedMinor: 350_000, balanceMinor: -50_000 },
      ),
    ],
    [
      'a waiting request on a debt',
      update({ reason: 'requestReceived', changes: [requestChange] }),
    ],
  ])(
    'asks for no payment when the participation is %s',
    async (_case, value) => {
      const html = await render(value);
      const out = text(html);

      expect(out).not.toContain('Otevřít platbu');
      expect(out).not.toContain('Zaplaťte');
      expect(out).not.toContain('Číslo účtu');
      expect(html).not.toContain('akcio-payment-qr');
      expect(primaryHref(html)).toBe(SIGN_IN_URL);
      expect(out).toContain('Zobrazit přihlášku');
      expect(asksForPayment(value)).toBe(false);
    },
  );

  it('tells a waitlisted participant to wait, without amounts', async () => {
    const out = text(
      await render(update({ terms: [waitlisted] }, { balanceMinor: 0 })),
    );

    expect(out).toContain('Zatím nic neplaťte.');
    expect(out).not.toContain('Předběžná cena');
    expect(out).not.toContain('Zbývá zaplatit');
  });

  it('tells a pending participant that the organizer decides', async () => {
    const out = text(
      await render(update({ terms: [pending] }, { balanceMinor: 0 })),
    );

    expect(out.match(/Čeká na rozhodnutí organizátora/g)).toHaveLength(1);
    expect(out).toContain('O čekajících termínech rozhodne organizátor');
  });

  it('confirms the recorded payment with its amount and day, then the total and the rest', async () => {
    const html = await render(
      update(
        { reason: 'paymentRecorded', terms: [confirmed] },
        {
          recorded: { amountMinor: 100_000, receivedOn: '2027-05-20' },
          receivedMinor: 250_000,
          balanceMinor: 50_000,
        },
      ),
    );
    const out = text(html);

    expect(out).toContain('Přijali jsme vaši platbu');
    expect(out).toContain(
      'Zaznamenali jsme platbu 1 000 Kč ze dne 20. 5. 2027.',
    );
    // The payment is the opening's; the step asks for the rest, with the
    // total of all payments behind it.
    expect(out.match(/1 000 Kč/g)).toHaveLength(1);
    expect(out).toContain(
      'Zaplaťte prosím zbývajících 500 Kč. Otevřít platbu Cena potvrzených termínů 3 000 Kč Zaplaceno celkem 2 500 Kč Číslo účtu',
    );
    expect(out).not.toContain('Přijatá platba');
    expect(out).not.toContain('Zbývá zaplatit');
    expect(primaryHref(html)).toBe(PAY_URL);
  });

  it('confirms a payment that settles the debt without asking for more', async () => {
    const html = await render(
      update(
        { reason: 'paymentRecorded', terms: [confirmed] },
        {
          recorded: { amountMinor: 200_000, receivedOn: '2026-10-28' },
          receivedMinor: 300_000,
          balanceMinor: 0,
        },
      ),
    );
    const out = text(html);

    expect(out).toContain(
      'Zaznamenali jsme platbu 2 000 Kč ze dne 28. 10. 2026.',
    );
    expect(out).toContain('Nemusíte nic dělat. Vše je uhrazeno.');
    expect(out).toContain(
      'Platby Cena potvrzených termínů 3 000 Kč Zaplaceno celkem 3 000 Kč',
    );
    expect(out).not.toContain('Zbývá zaplatit');
    expect(out).not.toContain('Číslo účtu');
    expect(html).not.toContain('akcio-payment-qr');
  });

  it('names an overpayment without promising a refund', async () => {
    const out = text(
      await render(
        update(
          { reason: 'paymentRecorded' },
          {
            recorded: { amountMinor: 500_000, receivedOn: '2026-10-28' },
            receivedMinor: 800_000,
            balanceMinor: -50_000,
          },
        ),
      ),
    );

    expect(out).toContain('Zaplaceno celkem 8 000 Kč');
    expect(out).toContain(
      'O naložení s přeplatkem 500 Kč se domluvte s organizátorem.',
    );
    expect(out).not.toContain('Přeplatek');
    expect(out).not.toContain('Zbývá zaplatit');
    expect(out).not.toMatch(/vrát|refund/i);
    expect(out).not.toContain('Číslo účtu');
  });

  it('leaves out the price of waitlisted terms from what remains to pay', async () => {
    const out = text(
      await render(
        update(
          { selectedPriceMinor: 900_000 },
          { receivedMinor: 200_000, balanceMinor: 250_000 },
        ),
      ),
    );

    expect(out).toContain('Zaplaťte prosím zbývajících 2 500 Kč.');
    expect(out).toContain(
      'Cena potvrzených termínů 4 500 Kč Zaplaceno 2 000 Kč',
    );
    expect(out).not.toContain('9 000 Kč');
  });

  it('says the participation is cancelled and names an overpayment without asking for payment', async () => {
    const out = text(
      await render(
        update(
          { reason: 'organizerChange', terms: [], selectedPriceMinor: 0 },
          { receivedMinor: 200_000, balanceMinor: -200_000, bank: null },
        ),
      ),
    );

    expect(out).toContain(
      'Účast je zrušená. O naložení s přeplatkem 2 000 Kč se domluvte s organizátorem.',
    );
    expect(out.match(/2 000 Kč/g)).toHaveLength(1);
    expect(out).not.toContain('Platby');
    expect(out).not.toContain('Zbývá zaplatit');
    expect(out).not.toContain('Předběžná cena');
    expect(out).not.toContain('Číslo účtu');
    // No terms remain: no empty list of them.
    expect(out).not.toContain('Vaše termíny');
  });

  it('says a waiting request changes nothing yet and keeps it apart from what still holds', async () => {
    const out = text(
      await render(
        update({
          reason: 'requestReceived',
          terms: [confirmed],
          proposedTerms: [confirmed, { ...pending, status: 'proposed' }],
          changes: [
            {
              label: 'Telefon',
              original: '+420600000000',
              proposed: '+420731987654',
            },
          ],
        }),
      ),
    );

    expect(out).toContain('Žádost o změnu čeká na schválení');
    expect(out).toContain('změna zatím neplatí');
    expect(out).toContain('platí vaše dosavadní přihláška');
    expect(out).toContain('Požadované změny');
    expect(out).toContain('Dosud: +420600000000');
    expect(out).toContain('Požadováno: +420731987654');
    expect(out).not.toContain('Nově');
    expect(out).toContain('Požadované termíny');
    expect(out).toContain('Čeká na schválení');
    expect(out).toContain('Stále platí');
    expect(out).not.toContain('Platby');
  });

  it('names an approved change as made', async () => {
    const out = text(
      await render(
        update({ reason: 'requestApproved', changes: [requestChange] }),
      ),
    );

    expect(out).toContain('Žádost o změnu byla schválena');
    expect(out).toContain('změna je provedená');
    expect(out).toContain('Provedené změny');
    expect(out).toContain('Nově: Společná doprava');
  });

  it('says a rejected request leaves the registration as it was, never calling its values new', async () => {
    const html = await render(
      update({ reason: 'requestRejected', changes: [requestChange] }),
    );
    const out = text(html);

    expect(out).toContain('Žádost o změnu byla zamítnuta');
    expect(out).toContain('Vaše přihláška zůstává beze změny.');
    expect(out).toContain('Zamítnuté změny');
    expect(out).toContain('Zůstává: Vlastní doprava');
    expect(out).toContain('Požadováno a zamítnuto: Společná doprava');
    expect(out).not.toContain('Nově');
    // The rejection is the opening; the debt's step follows it.
    expect(out.indexOf('zůstává beze změny')).toBeLessThan(
      out.indexOf('Otevřít platbu'),
    );
  });

  it('leaves out optional details that are missing, without empty sections', async () => {
    const out = text(
      await render(
        update(
          {
            reason: 'organizerChange',
            organizer: { name: 'Spolek Lipnice', email: null, phone: null },
          },
          {
            bank: {
              prefix: null,
              number: '2301234567',
              bankCode: '2010',
              variableSymbol: '2027014',
              reminderAt: null,
            },
          },
        ),
      ),
    );

    expect(out).toContain('Kontakt na organizátora Spolek Lipnice');
    expect(out).not.toContain('Provedené změny');
    expect(out).not.toContain('Datum připomenutí platby');
    expect(out).not.toMatch(/undefined|null/);
  });

  it('leaves out the sign-in link text when the contact differs from the account', async () => {
    const out = text(await render(update({ hasMagicLink: false })));

    expect(out).toContain('Tento e-mail neobsahuje přihlašovací odkaz');
    expect(out).not.toContain('Přihlašovací odkaz platí 15 minut');
  });

  it.each<[ParticipantUpdateReason, string]>([
    ['evaluation', 'akc.io — rozhodnutí o účasti: Tábor'],
    ['waitlistConfirmed', 'akc.io — uvolnilo se místo, účast potvrzena: Tábor'],
    ['organizerChange', 'akc.io — organizátor upravil přihlášku: Tábor'],
    ['balanceChanged', 'akc.io — změnila se částka k úhradě: Tábor'],
    ['requestReceived', 'akc.io — žádost o změnu čeká na schválení: Tábor'],
    ['requestApproved', 'akc.io — žádost o změnu schválena: Tábor'],
    ['requestRejected', 'akc.io — žádost o změnu zamítnuta: Tábor'],
    ['paymentRecorded', 'akc.io — platba přijata: Tábor'],
  ])('names the %s and the event in the subject', (reason, subject) => {
    expect(participantUpdateSubject({ reason, eventName: 'Tábor' })).toBe(
      subject,
    );
  });

  it('names the term that got a freed place in the subject and the opening', async () => {
    const freed = { ...waitlisted, status: 'confirmed' as const };
    const value = update({
      reason: 'waitlistConfirmed',
      terms: [confirmed, freed],
      freedTerms: [freed],
    });
    const out = text(await render(value));

    expect(participantUpdateSubject(value)).toBe(
      'akc.io — uvolnilo se místo, účast potvrzena v termínu 2. turnus: Letní tábor Lipnice 2027',
    );
    expect(out).toContain(
      'V termínu 2. turnus (11. 7. – 18. 7. 2027), kde jste byli náhradník, se uvolnilo místo a vaše účast v něm je potvrzená.',
    );
  });

  it('names several freed terms together', () => {
    expect(
      participantUpdateSubject({
        reason: 'waitlistConfirmed',
        eventName: 'Tábor',
        freedTerms: [confirmed, { ...waitlisted, status: 'confirmed' }],
      }),
    ).toBe(
      'akc.io — uvolnilo se místo, účast potvrzena v termínech 1. turnus, 2. turnus: Tábor',
    );
  });

  it('keeps the general freed-place wording for a message queued without the freed terms', async () => {
    const out = text(
      await render(
        update({
          reason: 'waitlistConfirmed',
          terms: [confirmed, { ...waitlisted, status: 'confirmed' }],
        }),
      ),
    );

    expect(out).toContain(
      'V termínu, kde jste byli náhradník, se uvolnilo místo a vaše účast je potvrzená.',
    );
  });
});
