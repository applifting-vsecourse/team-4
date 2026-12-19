import * as React from 'react';
import { Heading, Text } from 'react-email';
import { ParticipantUpdatePayload } from '@/modules/registrations/domain/participant-update';
import { EmailLayout } from './email-layout';
import { EmailNextStep } from './email-next-step';
import { EmailSecondaryLink } from './email-secondary-link';
import { EmailSectionTitle } from './email-section-title';
import { TermList } from './email-terms';
import {
  PARTICIPANT_UPDATE_COPY,
  showsAmounts,
  updateLead,
  updateNextStep,
  updateOverview,
} from './participant-update-copy';
import { PaymentDetails } from './payment-details';
import { hasOverviewRows, PaymentOverviewRows } from './payment-overview';
import { AMOUNT_REASONS, TERM_REASONS, UpdateFacts } from './update-facts';

export interface ParticipantUpdateProps {
  update: ParticipantUpdatePayload;
  /** The registration's detail, signed in when the contact is the account's e-mail. */
  url: string;
  /** The payment page the button and the QR code open. */
  payUrl: string;
}

const signInNote = (hasMagicLink: boolean): string =>
  hasMagicLink
    ? 'Přihlašovací odkaz platí 15 minut a jde použít jen jednou. Až vyprší, na stránce si můžete vyžádat nový.'
    : 'Přihlaste se e-mailem, který jste použili při registraci. Tento e-mail neobsahuje přihlašovací odkaz.';

/**
 * A participant update: what happened, then what to do with everything the
 * step needs (a payment with its transfer details), then the details of the
 * event and the rest of the registration, each said once.
 */
export const ParticipantUpdate = ({
  update,
  url,
  payUrl,
}: ParticipantUpdateProps): React.JSX.Element => {
  const copy = PARTICIPANT_UPDATE_COPY[update.reason];
  const step = updateNextStep(update);
  const bank = step.kind === 'pay' ? update.payment.bank : null;
  const overview = updateOverview(update);
  const paidLabel =
    update.reason === 'paymentRecorded' ? 'Zaplaceno celkem' : 'Zaplaceno';
  const amounts =
    bank === null &&
    AMOUNT_REASONS.has(update.reason) &&
    showsAmounts(update) &&
    hasOverviewRows(overview);
  return (
    <EmailLayout preview={`${copy.heading}: ${update.eventName}`}>
      <Heading className="text-2xl font-bold text-foreground mt-6 mb-0">
        {copy.heading}
      </Heading>
      <Text className="text-base text-muted-foreground mt-1 mb-0">
        {update.eventName}
      </Text>
      <Text className="text-foreground text-base leading-6 mb-2">
        {updateLead(update)}
      </Text>
      {bank ? (
        <EmailNextStep
          text={step.text}
          action={{ href: payUrl, label: 'Otevřít platbu' }}
        >
          <PaymentDetails
            bank={{
              ...bank,
              reminderAt: bank.reminderAt ? new Date(bank.reminderAt) : null,
            }}
            payUrl={payUrl}
            withQr
          >
            <PaymentOverviewRows overview={overview} paidLabel={paidLabel} />
          </PaymentDetails>
        </EmailNextStep>
      ) : (
        <EmailNextStep
          text={step.text}
          action={{ href: url, label: 'Zobrazit přihlášku' }}
          note={signInNote(update.hasMagicLink)}
        />
      )}

      <UpdateFacts update={update} />
      {amounts ? (
        <>
          <EmailSectionTitle>Platby</EmailSectionTitle>
          <PaymentOverviewRows overview={overview} paidLabel={paidLabel} />
        </>
      ) : null}
      {TERM_REASONS.has(update.reason) ? null : (
        <TermList
          title={
            update.reason === 'requestReceived' ? 'Stále platí' : 'Vaše termíny'
          }
          terms={update.terms}
        />
      )}
      <Contact organizer={update.organizer} />

      {bank ? (
        <EmailSecondaryLink
          text="Celou přihlášku najdete v"
          href={url}
          label="akc.io"
          note={signInNote(update.hasMagicLink)}
        />
      ) : null}
    </EmailLayout>
  );
};

const Contact = ({
  organizer,
}: {
  organizer: ParticipantUpdatePayload['organizer'];
}): React.JSX.Element => (
  <>
    <EmailSectionTitle>Kontakt na organizátora</EmailSectionTitle>
    <Text className="m-0 text-sm text-foreground">{organizer.name}</Text>
    {organizer.email ? (
      <Text className="m-0 text-sm text-foreground">{organizer.email}</Text>
    ) : null}
    {organizer.phone ? (
      <Text className="m-0 text-sm text-foreground">{organizer.phone}</Text>
    ) : null}
  </>
);
