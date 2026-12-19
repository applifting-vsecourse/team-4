import * as React from 'react';
import { RegistrationConfirmation } from '@/core/email/templates/registration-confirmation';
import {
  confirmationTerm,
  EVENT_NAME,
  FIRST,
  PAY_URL,
  SECOND,
  SIGN_IN_URL,
  THIRD,
} from './fixtures';

/** A confirmed, a waitlisted and a waiting term: only the confirmed one is due. */
const RegistrationReceivedMixed = (): React.JSX.Element => (
  <RegistrationConfirmation
    eventName={EVENT_NAME}
    terms={[
      confirmationTerm(FIRST, 300_000),
      confirmationTerm(SECOND, 350_000),
      confirmationTerm(THIRD, 320_000),
    ]}
    selectedPriceMinor={970_000}
    payment={{
      amountMinor: 300_000,
      variableSymbol: '2027014',
      account: { prefix: '19', number: '2301234567', bankCode: '2010' },
      reminderAt: new Date('2027-06-14T22:00:00.000Z'),
    }}
    url={SIGN_IN_URL}
    payUrl={PAY_URL}
  />
);

export default RegistrationReceivedMixed;
