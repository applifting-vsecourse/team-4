import * as React from 'react';
import { ParticipantUpdate } from '@/core/email/templates/participant-update';
import { SECOND, updateProps } from './fixtures';

/** Only a waitlisted term: nothing is due and nothing is asked for. */
const UpdateEvaluationWaitlisted = (): React.JSX.Element => (
  <ParticipantUpdate
    {...updateProps(
      { reason: 'evaluation', terms: [SECOND], selectedPriceMinor: 350_000 },
      { balanceMinor: 0 },
    )}
  />
);

export default UpdateEvaluationWaitlisted;
