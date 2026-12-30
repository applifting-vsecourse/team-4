import * as React from 'react';
import { ParticipantUpdatePayload } from '@/modules/registrations/domain/participant-update';
import { TermList } from './email-terms';
import { UpdateChanges } from './update-changes';

/**
 * The reasons whose own facts are the amounts. The opening names a recorded
 * payment; the price and the payments behind the result follow in the
 * payment step or, with nothing to pay, below it.
 */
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
 * The details of the event the message reports, below its next step: what
 * was decided, changed or requested. The rest of the registration follows as
 * a summary.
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
    case 'paymentRecorded':
      return null;
  }
};
