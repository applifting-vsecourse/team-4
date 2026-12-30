import * as React from 'react';
import { RegistrationConfirmation } from '@/core/email/templates/registration-confirmation';
import {
  confirmationTerm,
  EVENT_NAME,
  SIGN_IN_URL,
  term,
  THIRD,
} from './fixtures';

/** Every term waits for the organizer: nothing to pay yet. */
const RegistrationReceivedPending = (): React.JSX.Element => (
  <RegistrationConfirmation
    eventName={EVENT_NAME}
    terms={[
      confirmationTerm(THIRD, 320_000),
      confirmationTerm(
        term('4. turnus', '2027-07-25', '2027-08-01', 'pending'),
        320_000,
      ),
    ]}
    selectedPriceMinor={640_000}
    payment={null}
    url={SIGN_IN_URL}
    payUrl={null}
  />
);

export default RegistrationReceivedPending;
