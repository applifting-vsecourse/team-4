import * as React from 'react';
import { ParticipantMagicLink } from '@/core/email/templates/participant-magic-link';
import { SIGN_IN_URL } from './fixtures';

const ParticipantMagicLinkPreview = (): React.JSX.Element => (
  <ParticipantMagicLink url={SIGN_IN_URL} />
);

export default ParticipantMagicLinkPreview;
