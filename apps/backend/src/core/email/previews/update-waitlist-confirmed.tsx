import * as React from 'react';
import { ParticipantUpdate } from '@/core/email/templates/participant-update';
import { FIRST, SECOND, updateProps } from './fixtures';

/** A waitlisted term got its place; the first term is already paid. */
const UpdateWaitlistConfirmed = (): React.JSX.Element => (
  <ParticipantUpdate
    {...updateProps(
      {
        reason: 'waitlistConfirmed',
        terms: [FIRST, { ...SECOND, status: 'confirmed' }],
        freedTerms: [{ ...SECOND, status: 'confirmed' }],
      },
      { receivedMinor: 300_000, balanceMinor: 350_000 },
    )}
  />
);

export default UpdateWaitlistConfirmed;
