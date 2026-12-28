import * as React from 'react';
import { ParticipantUpdate } from '@/core/email/templates/participant-update';
import { FIRST, THIRD, updateProps } from './fixtures';

/** A request to add a term and change the phone, waiting for the organizer. */
const UpdateRequestReceived = (): React.JSX.Element => (
  <ParticipantUpdate
    {...updateProps({
      reason: 'requestReceived',
      terms: [FIRST],
      proposedTerms: [FIRST, { ...THIRD, status: 'proposed' }],
      changes: [
        {
          label: 'Telefon',
          original: '+420 600 000 000',
          proposed: '+420 731 987 654',
        },
      ],
    })}
  />
);

export default UpdateRequestReceived;
