import * as React from 'react';
import { ParticipantUpdate } from '@/core/email/templates/participant-update';
import { FIRST, updateProps } from './fixtures';

/** The second instalment settles the price. */
const UpdatePaymentRecordedPaid = (): React.JSX.Element => (
  <ParticipantUpdate
    {...updateProps(
      {
        reason: 'paymentRecorded',
        terms: [FIRST],
        selectedPriceMinor: 300_000,
      },
      {
        recorded: { amountMinor: 200_000, receivedOn: '2027-06-02' },
        receivedMinor: 300_000,
        balanceMinor: 0,
      },
    )}
  />
);

export default UpdatePaymentRecordedPaid;
