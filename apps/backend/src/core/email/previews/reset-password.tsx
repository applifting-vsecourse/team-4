import * as React from 'react';
import { ResetPassword } from '@/core/email/templates/reset-password';
import { APP_URL } from './fixtures';

const ResetPasswordPreview = (): React.JSX.Element => (
  <ResetPassword
    url={`${APP_URL}/api/auth/reset-password/preview-token?callbackURL=%2Freset-password`}
  />
);

export default ResetPasswordPreview;
