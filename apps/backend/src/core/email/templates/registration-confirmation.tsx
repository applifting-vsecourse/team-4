import * as React from 'react';
import { Heading, Section, Text } from 'react-email';
import { EmailLayout } from './email-layout';
import { EmailNextStep } from './email-next-step';
import { EmailSecondaryLink } from './email-secondary-link';
import { paymentOverview } from '@/modules/registrations/domain/payment-overview';
import { Row } from './email-row';
import { EmailSectionTitle } from './email-section-title';
import { TermList, TermOutcome } from './email-terms';
import { PaymentOverviewRows } from './payment-overview';
import { nextStep } from './next-step';
import { formatBankAccount, formatPragueDate } from './format';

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
  /** The participant's registrations, through a sign-in link. */
  url: string;
  /** The payment page; null when nothing is owed. */
  payUrl: string | null;
}

const SIGN_IN_NOTE =
  'Přihlašovací odkaz platí 15 minut a jde použít jen jednou. Až vyprší, na stránce si můžete vyžádat nový.';

export const confirmationSubject = (eventName: string): string =>
  `akc.io — přihláška přijata: ${eventName}`;

/**
 * A received registration is not a confirmed participation: the opening
 * names the state of each term and what to do now, the details follow.
 */
export const RegistrationConfirmation = ({
  eventName,
  terms,
  selectedPriceMinor,
  payment,
  url,
  payUrl,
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
  const step = nextStep(overview, terms);
  const payAction =
    step.kind === 'pay' && payUrl
      ? { href: payUrl, label: 'Otevřít platbu' }
      : null;
  const paying = payAction !== null;
  return (
    <EmailLayout preview={`Vaši přihlášku jsme přijali: ${eventName}`}>
      <Heading className="text-2xl font-bold text-foreground mt-6 mb-0">
        Přihláška přijata
      </Heading>
      <Text className="text-base text-muted-foreground mt-1 mb-0">
        {eventName}
      </Text>
      <Text className="text-foreground text-base leading-6 mb-2">
        {hasPending
          ? 'Vaši přihlášku jsme přijali. Přijetí ještě neznamená potvrzenou účast: o čekajících termínech rozhodne organizátor.'
          : 'Vaši přihlášku jsme přijali.'}
      </Text>
      <TermOutcome terms={terms} />
      <EmailNextStep
        text={payment ? `${step.text} Platební údaje najdete níže.` : step.text}
        action={payAction ?? { href: url, label: 'Moje přihlášky' }}
        note={paying ? undefined : SIGN_IN_NOTE}
      />

      <TermList title="Termíny" terms={terms} />
      <Section className="mt-3">
        <PaymentOverviewRows overview={overview} />
      </Section>
      {hasPending ? (
        <Text className="text-sm text-muted-foreground leading-5">
          Za termíny označené „Čeká na rozhodnutí organizátora“ zatím nic
          neplatíte; po potvrzení vám pošleme platební údaje.
        </Text>
      ) : null}
      {hasWaitlisted ? (
        <Text className="text-sm text-muted-foreground leading-5">
          U termínů označených „Náhradník“ zatím nemáte zajištěné místo. Za tyto
          termíny nic neplatíte.
        </Text>
      ) : null}

      {payment ? (
        <>
          <EmailSectionTitle>Platební údaje</EmailSectionTitle>
          <Row label="Číslo účtu" value={formatBankAccount(payment.account)} />
          <Row label="Variabilní symbol" value={payment.variableSymbol} />
          <Row
            label="Datum připomenutí platby"
            value={formatPragueDate(payment.reminderAt)}
          />
          {payUrl ? (
            <>
              <Text className="text-xs text-muted-foreground leading-5 mt-2 mb-0">
                Odkaz na platbu:
              </Text>
              <Text className="text-xs text-primary leading-5 break-all m-0">
                {payUrl}
              </Text>
            </>
          ) : null}
        </>
      ) : null}
      {paying ? (
        <EmailSecondaryLink
          text="Své přihlášky najdete v"
          href={url}
          label="akc.io"
          note={SIGN_IN_NOTE}
        />
      ) : null}
    </EmailLayout>
  );
};
