import { APIError, createAuthMiddleware } from 'better-auth/api';

export const PASSWORD_UNCHANGED = 'PASSWORD_SAME_AS_CURRENT';

/**
 * Refuses a reset to the password the account already has. It runs only for a
 * token that is still valid, so the answer is never given to a holder of a
 * dead link, and it leaves the token unused so the user can choose again.
 */
export const rejectUnchangedPassword = createAuthMiddleware(async (ctx) => {
  if (ctx.path !== '/reset-password') return;
  const body = ctx.body as { token?: string; newPassword?: string } | undefined;
  const token = body?.token ?? (ctx.query as { token?: string })?.token;
  if (!token || !body?.newPassword) return;

  const verification = await ctx.context.internalAdapter.findVerificationValue(
    `reset-password:${token}`,
  );
  if (!verification || verification.expiresAt < new Date()) return;

  const accounts = await ctx.context.internalAdapter.findAccounts(
    verification.value,
  );
  const hash = accounts.find(
    (account) => account.providerId === 'credential',
  )?.password;
  if (!hash) return;

  const unchanged = await ctx.context.password.verify({
    hash,
    password: body.newPassword,
  });
  if (unchanged) {
    throw new APIError('BAD_REQUEST', {
      code: PASSWORD_UNCHANGED,
      message: 'The new password is the same as the current one.',
    });
  }
});
