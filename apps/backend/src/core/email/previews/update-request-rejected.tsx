import * as React from 'react';
import { ParticipantUpdate } from '@/core/email/templates/participant-update';
import { FIRST, updateProps } from './fixtures';

/** A rejected request on a registration that still owes its price. */
const UpdateRequestRejected = (): React.JSX.Element => (
  <ParticipantUpdate
    {...updateProps({
      reason: 'requestRejected',
      terms: [FIRST],
      selectedPriceMinor: 300_000,
      changes: [
        {
          label: 'Termín 3. turnus (18. 7. – 25. 7. 2027)',
          original: 'Nepřihlášeno',
          proposed: 'Čeká na rozhodnutí organizátora',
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
