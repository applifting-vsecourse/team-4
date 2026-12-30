import * as React from 'react';
import { ParticipantUpdate } from '@/core/email/templates/participant-update';
import { FIRST, updateProps } from './fixtures';

/**
 * A rejected request on a registration that still owes its price. A request
 * lists the data it touches; its terms are not among the listed changes.
 */
const UpdateRequestRejected = (): React.JSX.Element => (
  <ParticipantUpdate
    {...updateProps({
      reason: 'requestRejected',
      terms: [FIRST],
      selectedPriceMinor: 300_000,
      changes: [
        {
          label: 'Telefon',
          original: '+420 600 000 000',
          proposed: '+420 731 987 654',
        },
        {
          label: 'Doprava tam',
          original: 'Vlastní doprava',
          proposed: 'Společná doprava',
        },
      ],
    })}
  />
);

export default UpdateRequestRejected;
