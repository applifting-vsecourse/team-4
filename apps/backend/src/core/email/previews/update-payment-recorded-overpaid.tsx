import * as React from 'react';
import { ParticipantUpdate } from '@/core/email/templates/participant-update';
import { FIRST, updateProps } from './fixtures';

/** A payment above what remained: an overpayment, no refund promised. */
const UpdatePaymentRecordedOverpaid = (): React.JSX.Element => (
  <ParticipantUpdate
    {...updateProps(
      {
        reason: 'paymentRecorded',
        terms: [FIRST],
        selectedPriceMinor: 300_000,
      },
      {
        recorded: { amountMinor: 250_000, receivedOn: '2027-06-02' },
        receivedMinor: 350_000,
        balanceMinor: -50_000,
      },
    )}
  />
);

export default UpdatePaymentRecordedOverpaid;
