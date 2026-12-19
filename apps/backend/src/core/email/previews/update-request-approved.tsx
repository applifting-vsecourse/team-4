import * as React from 'react';
import { ParticipantUpdate } from '@/core/email/templates/participant-update';
import { FIRST, updateProps } from './fixtures';

/** An approved change of details on a paid registration. */
const UpdateRequestApproved = (): React.JSX.Element => (
  <ParticipantUpdate
    {...updateProps(
      {
        reason: 'requestApproved',
        terms: [FIRST],
        selectedPriceMinor: 300_000,
        changes: [
          {
            label: 'Strava',
            original: 'Bez omezení',
            proposed: 'Vegetariánská',
          },
        ],
      },
      { receivedMinor: 300_000, balanceMinor: 0 },
    )}
  />
);

export default UpdateRequestApproved;
