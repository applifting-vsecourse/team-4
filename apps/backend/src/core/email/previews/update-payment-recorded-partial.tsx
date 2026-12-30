import * as React from 'react';
import { ParticipantUpdate } from '@/core/email/templates/participant-update';
import { FIRST, updateProps } from './fixtures';

/** A first instalment: part of the price remains. */
const UpdatePaymentRecordedPartial = (): React.JSX.Element => (
  <ParticipantUpdate
    {...updateProps(
      {
        reason: 'paymentRecorded',
        terms: [FIRST],
        selectedPriceMinor: 300_000,
      },
      {
        recorded: { amountMinor: 100_000, receivedOn: '2027-05-20' },
        receivedMinor: 100_000,
        balanceMinor: 200_000,
      },
    )}
  />
);

export default UpdatePaymentRecordedPartial;
