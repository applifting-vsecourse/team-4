import { Config } from '@/shared/config/config.service';
import { ConsoleMailerAdapter } from './adapters/console-mailer/services/console-mailer-adapter';
import { createAdapter } from './mail.module';
import { ReservedDomainEmailService } from './services/reserved-domain-email.service';

jest.mock('nodemailer', () => ({
  createTransport: (): object => ({ sendMail: jest.fn() }),
}));

const smtp = {
  smtpHost: 'smtp.example.com',
  smtpUsername: 'user',
  smtpPassword: 'secret',
  smtpPort: 587,
  smtpSecure: false,
};

// Config's env fields are accessors, so the tests use a plain stand-in that
// borrows the real isDevelopmentLike rule.
const configFor = (
  values: { nodeEnv?: string } & Record<string, unknown>,
): Config =>
  ({
    ...values,
    isDevelopmentLike: Object.getOwnPropertyDescriptor(
      Config.prototype,
      'isDevelopmentLike',
    )?.get?.call(values),
  }) as unknown as Config;

describe('createAdapter', () => {
  it.each(['production', undefined, 'staging'])(
    'sends through SMTP when it is configured (NODE_ENV=%s)',
    (nodeEnv) => {
      expect(createAdapter(configFor({ ...smtp, nodeEnv }))).toBeInstanceOf(
        ReservedDomainEmailService,
      );
    },
  );

  it.each(['production', undefined, 'staging'])(
    'refuses to start without SMTP outside development and test (NODE_ENV=%s)',
    (nodeEnv) => {
      expect(() => createAdapter(configFor({ nodeEnv }))).toThrow(/SMTP_HOST/);
    },
  );

  it.each(['production', undefined])(
    'refuses a partial SMTP configuration (NODE_ENV=%s)',
    (nodeEnv) => {
      expect(() =>
        createAdapter(configFor({ ...smtp, smtpPassword: undefined, nodeEnv })),
      ).toThrow(/SMTP_PASSWORD/);
    },
  );

  it.each(['development', 'test'])(
    'falls back to the console transport in %s',
    (nodeEnv) => {
      expect(createAdapter(configFor({ nodeEnv }))).toBeInstanceOf(
        ConsoleMailerAdapter,
      );
    },
  );
});
