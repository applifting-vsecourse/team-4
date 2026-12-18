import * as React from 'react';
import { Heading, Link, Text } from 'react-email';
import { ParticipantUpdatePayload } from '@/modules/registrations/domain/participant-update';
import { EmailLayout } from './email-layout';
import { EmailNextStep } from './email-next-step';
import { EmailSectionTitle } from './email-section-title';
import { TermList, TermOutcome } from './email-terms';
import {
  PARTICIPANT_UPDATE_COPY,
  showsAmounts,
  updateLead,
  updateNextStep,
  updateOverview,
} from './participant-update-copy';
import { PaymentDetails } from './payment-details';
import { PaymentOverviewRows } from './payment-overview';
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
 * A participant update: what happened and what to do first, then the details
 * of the event, then the rest of the registration as a summary.
 */
export const ParticipantUpdate = ({
  update,
  url,
  payUrl,
}: ParticipantUpdateProps): React.JSX.Element => {
  const copy = PARTICIPANT_UPDATE_COPY[update.reason];
  const step = updateNextStep(update);
  const paying = step.kind === 'pay';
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
      {TERM_REASONS.has(update.reason) ? (
        <TermOutcome terms={update.terms} />
      ) : null}
      <EmailNextStep
        text={step.text}
        action={
          paying
            ? { href: payUrl, label: 'Otevřít platbu' }
            : { href: url, label: 'Zobrazit přihlášku' }
        }
        note={paying ? undefined : signInNote(update.hasMagicLink)}
      />

      <UpdateFacts update={update} />
      <UpdateSummary update={update} />
      {paying && update.payment.bank ? (
        <PaymentDetails bank={update.payment.bank} payUrl={payUrl} />
      ) : null}
      <Contact organizer={update.organizer} />

      {paying ? (
        <>
          <Text className="text-sm text-foreground leading-5 mt-6 mb-0">
            Celou přihlášku najdete v{' '}
            <Link href={url} className="text-primary underline">
              akc.io
            </Link>
            .
          </Text>
          <Text className="text-muted-foreground text-xs leading-5 mt-1 mb-0">
            {signInNote(update.hasMagicLink)}
          </Text>
        </>
      ) : null}
    </EmailLayout>
  );
};

/** The terms and amounts the event's own details did not already show. */
const UpdateSummary = ({
  update,
}: {
  update: ParticipantUpdatePayload;
}): React.JSX.Element => (
  <>
    {TERM_REASONS.has(update.reason) ? null : (
      <TermList
        title={
          update.reason === 'requestReceived' ? 'Stále platí' : 'Vaše termíny'
        }
        terms={update.terms}
      />
    )}
    {/* A waiting request changes no amount, so it shows none. */}
    {update.reason === 'requestReceived' ||
    AMOUNT_REASONS.has(update.reason) ||
    !showsAmounts(update) ? null : (
      <>
        <EmailSectionTitle>Platby</EmailSectionTitle>
        <PaymentOverviewRows overview={updateOverview(update)} />
      </>
    )}
  </>
);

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
