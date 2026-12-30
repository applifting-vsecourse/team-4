import * as React from 'react';
import { ParticipantUpdate } from '@/core/email/templates/participant-update';
import { FIRST, THIRD, updateProps } from './fixtures';

/** The participant added a confirmed term after paying the first one. */
const UpdateBalanceChanged = (): React.JSX.Element => (
  <ParticipantUpdate
    {...updateProps(
      {
        reason: 'balanceChanged',
        terms: [FIRST, { ...THIRD, status: 'confirmed' }],
        selectedPriceMinor: 620_000,
      },
      { receivedMinor: 300_000, balanceMinor: 320_000 },
    )}
  />
);

export default UpdateBalanceChanged;
