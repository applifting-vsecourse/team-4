import * as React from 'react';
import { ParticipantUpdate } from '@/core/email/templates/participant-update';
import { updateProps } from './fixtures';

/** One term confirmed, one waitlisted: the confirmed one is due. */
const UpdateEvaluationMixed = (): React.JSX.Element => (
  <ParticipantUpdate {...updateProps({ reason: 'evaluation' })} />
);

export default UpdateEvaluationMixed;
