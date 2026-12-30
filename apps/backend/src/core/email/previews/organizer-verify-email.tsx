import * as React from 'react';
import { VerifyEmail } from '@/core/email/templates/verify-email';
import { APP_URL } from './fixtures';

const OrganizerVerifyEmail = (): React.JSX.Element => (
  <VerifyEmail
    url={`${APP_URL}/api/auth/verify-email?token=preview-token&callbackURL=%2F`}
  />
);

export default OrganizerVerifyEmail;
