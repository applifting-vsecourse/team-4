import * as React from 'react';
import { ParticipantUpdate } from '@/core/email/templates/participant-update';
import { updateProps } from './fixtures';

/** Every term released after a payment: an overpayment, nothing to pay. */
const UpdateOrganizerCancelled = (): React.JSX.Element => (
  <ParticipantUpdate
    {...updateProps(
      {
        reason: 'organizerChange',
        terms: [],
        selectedPriceMinor: 0,
        changes: [
          {
            label: 'Termín 1. turnus (4. 7. – 11. 7. 2027)',
            original: 'Potvrzeno',
            proposed: 'Odhlášeno',
          },
        ],
      },
      { receivedMinor: 200_000, balanceMinor: -200_000, bank: null },
    )}
  />
);

export default UpdateOrganizerCancelled;
