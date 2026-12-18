import { brandLogo } from '@/core/email/brand-logo';
import { EmailService } from '@/core/email/interfaces/email-service.interface';
import { renderEmail } from '@/core/email/render';
import { ResetPassword } from '@/core/email/templates/reset-password';
import {
  VERIFY_EMAIL_SUBJECT,
  VerifyEmail,
} from '@/core/email/templates/verify-email';
import { PrismaService } from '@/core/prisma/prisma.service';
import { betterAuthCoreConfig } from '@/shared/auth/config/better-auth.config';
import { rejectUnchangedPassword } from '@/shared/auth/hooks/reject-unchanged-password.hook';
import { Config } from '@/shared/config/config.service';
import { Inject, Provider } from '@nestjs/common';
import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { openAPI } from 'better-auth/plugins';

const createAuth = (
  prismaService: PrismaService,
  config: Config,
  emailProvider: EmailService,
  // eslint-disable-next-line @typescript-eslint/explicit-function-return-type
) =>
  betterAuth({
    // Without this better-auth can only guess its own URL from the request,
    // which breaks callbacks and links built outside a request (e.g. the seed).
    baseURL: config.backendUrl,
    database: prismaAdapter(prismaService, {
      provider: 'postgresql',
    }),
    // The core config comes first so it cannot replace the options set here.
    ...betterAuthCoreConfig,
    emailAndPassword: {
      ...betterAuthCoreConfig.emailAndPassword,
      enabled: true,
      // A reset ends every session of the account, including a stolen one.
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, token }) => {
        // BetterAuth checks the token when the link opens and redirects to the
        // page with the token, or with `error` once it is used or expired.
        const callbackURL = `${config.frontendUrl}/${config.frontendResetPasswordUrl}`;
        const passwordResetUrl = `${config.backendUrl}/api/auth/reset-password/${encodeURIComponent(token)}?callbackURL=${encodeURIComponent(callbackURL)}`;
        const html = await renderEmail(ResetPassword, {
          url: passwordResetUrl,
        });
        await emailProvider.sendEmail(
          user.email,
          'Obnovení hesla v akc.io',
          html,
          [brandLogo],
        );
      },
    },
    hooks: { before: rejectUnchangedPassword },
    trustedOrigins: [config.frontendUrl],
    emailVerification: {
      sendVerificationEmail: async ({ user, url }) => {
        const html = await renderEmail(VerifyEmail, { url });
        await emailProvider.sendEmail(user.email, VERIFY_EMAIL_SUBJECT, html, [
          brandLogo,
        ]);
      },
      sendOnSignUp: true,
    },
    // The OpenAPI reference and schema endpoints exist outside production only.
    // The plugin adds no tables, so it stays out of the core (migration) config.
    plugins: [
      ...(betterAuthCoreConfig.plugins ?? []),
      ...(config.isDevelopmentLike ? [openAPI()] : []),
    ],
  });

export type BetterAuth = ReturnType<typeof createAuth>;

export const betterAuthProvider: Provider = {
  provide: 'BetterAuth',
  useFactory: (
    prismaService: PrismaService,
    config: Config,
    emailProvider: EmailService,
  ) => createAuth(prismaService, config, emailProvider),
  inject: [PrismaService, Config, 'EmailService'],
};

export const InjectBetterAuth = Inject('BetterAuth');
