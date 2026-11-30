import * as React from 'react';
import { Heading, Img, Section, Text } from 'react-email';
import {
  balanceKind,
  ParticipantUpdatePayload,
  ParticipantUpdateReason,
  UpdateChange,
  UpdateTerm,
} from '@/modules/registrations/domain/participant-update';
import { QR_CID } from '../qr-code';
import { EmailButton, EmailLayout, EmailRule } from './email-layout';
import { paymentOverview } from '@/modules/registrations/domain/payment-overview';
import { Row } from './email-row';
import { PaymentOverviewRows } from './payment-overview';
import {
  formatBankAccount,
  formatDateRange,
  formatMoney,
  formatPragueDate,
} from './format';

/** Fixed copy per reason; the event name is the only variable (F45-1). */
export const PARTICIPANT_UPDATE_COPY: Record<
  ParticipantUpdateReason,
  { subject: string; heading: string; sentence: string }
> = {
  evaluation: {
    subject: 'výsledek vyhodnocení přihlášek',
    heading: 'Výsledek vyhodnocení',
    sentence:
      'Organizátor vyhodnotil přihlášky. Za termíny, ve kterých jste náhradník, nic neplatíte.',
  },
  waitlistConfirmed: {
    subject: 'místo potvrzeno',
    heading: 'Uvolnilo se místo',
    sentence:
      'V jednom z vašich termínů se uvolnilo místo a vaše účast je nyní potvrzená.',
  },
  organizerChange: {
    subject: 'změna přihlášky',
    heading: 'Organizátor upravil vaši přihlášku',
    sentence: 'Organizátor upravil vaši přihlášku. Níže je její aktuální stav.',
  },
  balanceChanged: {
    subject: 'nová částka k úhradě',
    heading: 'Změnila se částka k úhradě',
    sentence: 'Po úpravě vaší přihlášky se změnila částka k úhradě.',
  },
  requestReceived: {
    subject: 'žádost o změnu přijata',
    heading: 'Žádost čeká na schválení',
    sentence:
      'Vaši žádost o změnu jsme přijali a rozhodne o ní organizátor. Do té doby platí dosavadní přihláška.',
  },
  requestApproved: {
    subject: 'žádost schválena',
    heading: 'Žádost byla schválena',
    sentence: 'Organizátor schválil vaši žádost o změnu. Změna je provedená.',
  },
  requestRejected: {
    subject: 'žádost zamítnuta',
    heading: 'Žádost byla zamítnuta',
    sentence:
      'Organizátor zamítl vaši žádost o změnu. Přihláška zůstává beze změny.',
  },
  paymentRecorded: {
    subject: 'platba přijata',
    heading: 'Přijali jsme vaši platbu',
    sentence: 'Zaznamenali jsme vaši platbu.',
  },
};

export const participantUpdateSubject = (
  reason: ParticipantUpdateReason,
  eventName: string,
): string =>
  `akc.io — ${PARTICIPANT_UPDATE_COPY[reason].subject}: ${eventName}`;

export interface ParticipantUpdateProps {
  update: ParticipantUpdatePayload;
  /** The registration's detail, signed in when the contact is the account's e-mail. */
  url: string;
  /** The payment page the QR code encodes. */
  payUrl: string;
}

const STATUS_LABELS: Record<UpdateTerm['status'], string> = {
  confirmed: 'Potvrzeno',
  waitlisted: 'Náhradník',
  pending: 'Čeká na rozhodnutí organizátora',
  proposed: 'Čeká na schválení',
  cancelled: 'Odhlášeno',
};

const STATUS_COLORS: Record<UpdateTerm['status'], string> = {
  confirmed: 'text-success',
  waitlisted: 'text-warning',
  pending: 'text-muted-foreground',
  proposed: 'text-muted-foreground',
  cancelled: 'text-muted-foreground',
};

const TermList = ({
  title,
  terms,
}: {
  title: string;
  terms: UpdateTerm[];
}): React.JSX.Element => (
  <>
    <Text className="text-base font-semibold text-foreground mt-6 mb-1">
      {title}
    </Text>
    {terms.map((term, index) => (
      <Section
        key={index}
        className="border-solid border-0 border-t border-border py-2"
      >
        <table width="100%" role="presentation" cellPadding={0} cellSpacing={0}>
          <tbody>
            <tr>
              <td className="align-top">
                <Text className="m-0 text-sm font-semibold text-foreground">
                  {term.label}
                </Text>
                <Text className="m-0 text-sm text-muted-foreground">
                  {formatDateRange(term.startDate, term.endDate)}
                </Text>
              </td>
              <td className="align-top text-right">
                <Text
                  className={`m-0 text-xs font-semibold ${STATUS_COLORS[term.status]}`}
                >
                  {STATUS_LABELS[term.status]}
                </Text>
              </td>
            </tr>
          </tbody>
        </table>
      </Section>
    ))}
    <EmailRule className="my-0" />
  </>
);

const CHANGE_TITLES: Partial<Record<ParticipantUpdateReason, string>> = {
  organizerChange: 'Provedené změny',
  requestReceived: 'Navrhované změny údajů',
  requestApproved: 'Provedené změny údajů',
  requestRejected: 'Zamítnuté změny údajů',
};

const Changes = ({
  title,
  changes,
}: {
  title: string;
  changes: UpdateChange[];
}): React.JSX.Element => (
  <>
    <Text className="text-base font-semibold text-foreground mt-6 mb-1">
      {title}
    </Text>
    {changes.map((change, index) => (
      <Section
        key={index}
        className="border-solid border-0 border-t border-border py-2"
      >
        <Text className="m-0 text-sm font-semibold text-foreground">
          {change.label}
        </Text>
        <Text className="m-0 text-sm text-muted-foreground">
          Dosud: {change.original}
        </Text>
        <Text className="m-0 text-sm text-foreground">
          Nově: {change.proposed}
        </Text>
      </Section>
    ))}
    <EmailRule className="my-0" />
  </>
);

const Payments = ({
  update,
  payUrl,
}: {
  update: ParticipantUpdatePayload;
  payUrl: string;
}): React.JSX.Element => {
  const { payment } = update;
  const kind = balanceKind(payment.balanceMinor);
  const { bank } = payment;
  const overview = paymentOverview({
    terms: update.terms,
    selectedPriceMinor: update.selectedPriceMinor ?? 0,
    // Confirmed terms are what the balance is measured against.
    dueMinor: payment.balanceMinor + payment.receivedMinor,
    paidMinor: payment.receivedMinor,
  });
  // Older queued messages carry no price: nothing to say before confirmation.
  if (
    overview.kind === 'preliminary' &&
    update.selectedPriceMinor === undefined &&
    payment.receivedMinor === 0
  ) {
    return <></>;
  }
  return (
    <>
      <Text className="text-base font-semibold text-foreground mt-6 mb-1">
        Platby
      </Text>
      <PaymentOverviewRows overview={overview} />
      {kind === 'debt' && bank ? (
        <Section className="bg-secondary rounded-card p-4 mt-4">
          <Text className="text-base font-semibold text-foreground m-0 mb-2">
            Platební údaje
          </Text>
          <Row
            label="Číslo účtu"
            value={formatBankAccount({
              prefix: bank.prefix,
              number: bank.number,
              bankCode: bank.bankCode,
            })}
          />
          <Row label="Variabilní symbol" value={bank.variableSymbol} />
          {bank.reminderAt ? (
            <Row
              label="Datum připomenutí platby"
              value={formatPragueDate(new Date(bank.reminderAt))}
            />
          ) : null}
          <Section className="mt-3">
            <Img
              src={`cid:${QR_CID}`}
              width={160}
              height={160}
              alt="QR kód pro platbu"
            />
            <Text className="text-xs text-muted-foreground leading-5 mt-2 mb-0">
              Kód vede na stránku platby. Funguje-li váš e-mail bez obrázků,
              použijte odkaz: {payUrl}
            </Text>
          </Section>
        </Section>
      ) : null}
    </>
  );
};

export const ParticipantUpdate = ({
  update,
  url,
  payUrl,
}: ParticipantUpdateProps): React.JSX.Element => {
  const copy = PARTICIPANT_UPDATE_COPY[update.reason];
  const proposed = update.proposedTerms;
  const { organizer } = update;
  return (
    <EmailLayout preview={`${copy.heading}: ${update.eventName}`}>
      <Heading className="text-2xl font-bold text-foreground mt-6 mb-0">
        {copy.heading}
      </Heading>
      <Text className="text-base text-foreground mt-1">{update.eventName}</Text>
      <Text className="text-foreground text-base leading-6">
        {copy.sentence}
      </Text>

      {update.changes.length > 0 ? (
        <Changes
          title={CHANGE_TITLES[update.reason] ?? 'Změny údajů'}
          changes={update.changes}
        />
      ) : null}
      <TermList
        title={proposed ? 'Stále platí' : 'Vaše termíny'}
        terms={update.terms}
      />
      {proposed ? <TermList title="Navrhovaná změna" terms={proposed} /> : null}
      {update.reason === 'requestReceived' ? null : (
        <Payments update={update} payUrl={payUrl} />
      )}

      <Text className="text-base font-semibold text-foreground mt-6 mb-1">
        Kontakt na organizátora
      </Text>
      <Text className="m-0 text-sm text-foreground">{organizer.name}</Text>
      {organizer.email ? (
        <Text className="m-0 text-sm text-foreground">{organizer.email}</Text>
      ) : null}
      {organizer.phone ? (
        <Text className="m-0 text-sm text-foreground">{organizer.phone}</Text>
      ) : null}

      <Section className="my-6">
        <EmailButton href={url}>Zobrazit přihlášku</EmailButton>
        <Text className="text-muted-foreground text-xs leading-5 mt-2 mb-0">
          {update.hasMagicLink
            ? 'Přihlašovací odkaz platí 15 minut a jde použít jen jednou. Až vyprší, na stránce si můžete vyžádat nový.'
            : 'Přihlaste se e-mailem, který jste použili při registraci. Tento e-mail neobsahuje přihlašovací odkaz.'}
        </Text>
      </Section>
    </EmailLayout>
  );
};

export default ParticipantUpdate;
