import * as React from 'react';
import { Heading, Section, Text } from 'react-email';
import { EmailLayout } from './email-layout';
import { EmailNextStep } from './email-next-step';
import { EmailSecondaryLink } from './email-secondary-link';
import { paymentOverview } from '@/modules/registrations/domain/payment-overview';
import { TermList } from './email-terms';
import { hasOverviewRows, PaymentOverviewRows } from './payment-overview';
import { PaymentDetails } from './payment-details';
import { nextStep } from './next-step';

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
 * A received registration is not a confirmed participation: the opening and
 * its next step say what to do now, the terms list the state of each once.
 */
export const RegistrationConfirmation = ({
  eventName,
  terms,
  selectedPriceMinor,
  payment,
  url,
  payUrl,
}: RegistrationConfirmationProps): React.JSX.Element => {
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
  const paying = step.kind === 'pay' && payUrl !== null && payment !== null;
  // Without a payment the next step itself says who decides on waiting terms.
  const lead =
    paying && terms.some((term) => term.status === 'pending')
      ? 'Vaši přihlášku jsme přijali. O čekajících termínech rozhodne organizátor.'
      : 'Vaši přihlášku jsme přijali.';
  return (
    <EmailLayout preview={`Vaši přihlášku jsme přijali: ${eventName}`}>
      <Heading className="text-2xl font-bold text-foreground mt-6 mb-0">
        Přihláška přijata
      </Heading>
      <Text className="text-base text-muted-foreground mt-1 mb-0">
        {eventName}
      </Text>
      <Text className="text-foreground text-base leading-6 mb-2">{lead}</Text>
      {paying ? (
        <EmailNextStep
          text={step.text}
          action={{ href: payUrl, label: 'Otevřít platbu' }}
        >
          <PaymentDetails
            bank={{
              ...payment.account,
              variableSymbol: payment.variableSymbol,
              reminderAt: payment.reminderAt,
            }}
            payUrl={payUrl}
            withQr={false}
          />
        </EmailNextStep>
      ) : (
        <EmailNextStep
          text={step.text}
          action={{ href: url, label: 'Moje přihlášky' }}
          note={SIGN_IN_NOTE}
        />
      )}

      <TermList title="Termíny" terms={terms} />
      {hasOverviewRows(overview) ? (
        <Section className="mt-3">
          <PaymentOverviewRows overview={overview} />
        </Section>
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
