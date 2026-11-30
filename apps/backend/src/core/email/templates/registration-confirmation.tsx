import * as React from 'react';
import { Heading, Section, Text } from 'react-email';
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

export interface ConfirmationTerm {
  label: string;
  startDate: string;
  endDate: string;
  priceMinor: number;
  status: 'pending' | 'confirmed' | 'waitlisted';
}

export interface ConfirmationPayment {
  amountMinor: number;
  variableSymbol: string;
  account: { prefix: string | null; number: string; bankCode: string };
  reminderAt: Date;
}

export interface RegistrationConfirmationProps {
  eventName: string;
  terms: ConfirmationTerm[];
  selectedPriceMinor: number;
  /** Null when nothing is due: no reminder date and no request to pay. */
  payment: ConfirmationPayment | null;
  url: string;
}

const STATUS_LABEL: Record<ConfirmationTerm['status'], string> = {
  pending: 'Čeká na rozhodnutí organizátora',
  confirmed: 'Potvrzeno',
  waitlisted: 'Náhradník',
};

const STATUS_TONE: Record<ConfirmationTerm['status'], string> = {
  pending: 'text-muted-foreground',
  confirmed: 'text-success',
  waitlisted: 'text-warning',
};

export const confirmationSubject = (eventName: string): string =>
  `akc.io — přihláška přijata: ${eventName}`;

export const RegistrationConfirmation = ({
  eventName,
  terms,
  selectedPriceMinor,
  payment,
  url,
}: RegistrationConfirmationProps): React.JSX.Element => {
  const hasPending = terms.some((term) => term.status === 'pending');
  const hasWaitlisted = terms.some((term) => term.status === 'waitlisted');
  // Nothing is paid before the e-mail goes out; only confirmed terms are due.
  const overview = paymentOverview({
    terms,
    selectedPriceMinor,
    dueMinor: terms
      .filter((term) => term.status === 'confirmed')
      .reduce((sum, term) => sum + term.priceMinor, 0),
    paidMinor: 0,
  });
  return (
    <EmailLayout preview={`Vaši přihlášku jsme přijali: ${eventName}`}>
      <Heading className="text-2xl font-bold text-foreground mt-6 mb-0">
        Přihláška přijata
      </Heading>
      <Text className="text-base text-foreground mt-1">{eventName}</Text>
      <Text className="text-foreground text-base leading-6">
        Vaši přihlášku jsme přijali. Níže najdete stav účasti v jednotlivých
        termínech a případné platební instrukce.
      </Text>

      <Text className="text-base font-semibold text-foreground mt-6 mb-1">
        Termíny
      </Text>
      {terms.map((term, index) => (
        <Section
          key={index}
          className="border-solid border-0 border-t border-border py-2"
        >
          <table
            width="100%"
            role="presentation"
            cellPadding={0}
            cellSpacing={0}
          >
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
                    className={`m-0 text-xs font-semibold ${STATUS_TONE[term.status]}`}
                  >
                    {STATUS_LABEL[term.status]}
                  </Text>
                </td>
              </tr>
            </tbody>
          </table>
        </Section>
      ))}
      <EmailRule className="my-0" />

      <Section className="mt-3">
        <PaymentOverviewRows overview={overview} />
      </Section>

      {hasPending ? (
        <Text className="text-sm text-muted-foreground leading-5">
          O účasti v termínech označených „Čeká na rozhodnutí organizátora“
          rozhodne organizátor. Za tyto termíny zatím nic neplatíte; po
          potvrzení vám pošleme platební instrukce.
        </Text>
      ) : null}
      {hasWaitlisted ? (
        <Text className="text-sm text-muted-foreground leading-5">
          U termínů označených „Náhradník“ zatím nemáte zajištěné místo. Za tyto
          termíny nic neplatíte.
        </Text>
      ) : null}

      {payment ? (
        <Section className="bg-secondary rounded-card p-4 mt-4">
          <Text className="text-base font-semibold text-foreground m-0 mb-2">
            Platební instrukce
          </Text>
          <Row
            label="Datum připomenutí platby"
            value={formatPragueDate(payment.reminderAt)}
          />
          <Row label="Číslo účtu" value={formatBankAccount(payment.account)} />
          <Row label="Variabilní symbol" value={payment.variableSymbol} />
        </Section>
      ) : null}

      <Section className="my-6">
        <EmailButton href={url}>Moje přihlášky</EmailButton>
        <Text className="text-muted-foreground text-xs leading-5 mt-2 mb-0">
          Přihlašovací odkaz platí 15 minut a jde použít jen jednou. Až vyprší,
          na stránce si můžete vyžádat nový.
        </Text>
      </Section>
    </EmailLayout>
  );
};

export default RegistrationConfirmation;
