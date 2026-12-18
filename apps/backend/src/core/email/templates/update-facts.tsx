import * as React from 'react';
import { ParticipantUpdatePayload } from '@/modules/registrations/domain/participant-update';
import { Row } from './email-row';
import { EmailSectionTitle } from './email-section-title';
import { TermList } from './email-terms';
import { formatDateRange, formatMoney } from './format';
import { showsAmounts, updateOverview } from './participant-update-copy';
import { PaymentOverviewRows } from './payment-overview';
import { UpdateChanges } from './update-changes';

/** The reasons whose own facts are the amounts, not the terms or changes. */
export const AMOUNT_REASONS = new Set<ParticipantUpdatePayload['reason']>([
  'balanceChanged',
  'paymentRecorded',
]);

/** The reasons whose own facts are the terms and their states. */
export const TERM_REASONS = new Set<ParticipantUpdatePayload['reason']>([
  'evaluation',
  'waitlistConfirmed',
]);

/**
 * The details of the event the message reports, right below its opening:
 * what was decided, changed, requested or paid. The rest of the registration
 * follows as a summary.
 */
export const UpdateFacts = ({
  update,
}: {
  update: ParticipantUpdatePayload;
}): React.JSX.Element | null => {
  switch (update.reason) {
    case 'evaluation':
    case 'waitlistConfirmed':
      return <TermList title="Vaše termíny" terms={update.terms} />;
    case 'organizerChange':
    case 'requestApproved':
      return <UpdateChanges wording="made" changes={update.changes} />;
    case 'requestRejected':
      return <UpdateChanges wording="rejected" changes={update.changes} />;
    case 'requestReceived':
      return (
        <>
          <UpdateChanges wording="requested" changes={update.changes} />
          <TermList
            title="Požadované termíny"
            terms={update.proposedTerms ?? []}
          />
        </>
      );
    case 'balanceChanged':
      return showsAmounts(update) ? (
        <>
          <EmailSectionTitle>Platby</EmailSectionTitle>
          <PaymentOverviewRows overview={updateOverview(update)} />
        </>
      ) : null;
    case 'paymentRecorded':
      return <RecordedPayment update={update} />;
  }
};

/** The one payment, then the total of all payments and what remains. */
const RecordedPayment = ({
  update,
}: {
  update: ParticipantUpdatePayload;
}): React.JSX.Element => {
  const { recorded, receivedMinor } = update.payment;
  const overview = updateOverview(update);
  return (
    <>
      <EmailSectionTitle>Platba</EmailSectionTitle>
      {recorded ? (
        <>
          <Row
            label="Přijatá platba"
            value={formatMoney(recorded.amountMinor)}
            strong
          />
          <Row
            label="Datum platby"
            value={formatDateRange(recorded.receivedOn, recorded.receivedOn)}
          />
        </>
      ) : null}
      {overview.kind === 'confirmed' ? null : (
        <Row label="Zaplaceno celkem" value={formatMoney(receivedMinor)} />
      )}
      <PaymentOverviewRows overview={overview} paidLabel="Zaplaceno celkem" />
    </>
  );
};
