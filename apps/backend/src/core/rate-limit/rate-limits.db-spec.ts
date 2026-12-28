import { randomUUID } from 'node:crypto';
import { PrismaModule } from '@/core/prisma/prisma.module';
import { PrismaService } from '@/core/prisma/prisma.service';
import { TOO_MANY_REQUESTS_MESSAGE } from '@/core/rate-limit/rate-limit';
import { RateLimiter } from '@/core/rate-limit/rate-limiter.service';
import { trustProxies } from '@/core/rate-limit/trust-proxy';
import { AccommodationEvaluationRepository } from '@/modules/accommodation/repositories/accommodation-evaluation.repository';
import {
  HardAttributeAnswers,
  RegistrationHardAttributeAnswers,
} from '@/modules/accommodation/repositories/hard-attribute-answers.repository';
import { TermFeasibility } from '@/modules/accommodation/services/term-feasibility';
import { ParticipantAccessController } from '@/modules/participant-access/controllers/participant-access.controller';
import { LINK_REQUESTED_MESSAGE } from '@/modules/participant-access/domain/participant-access';
import { ParticipantSessionGuard } from '@/modules/participant-access/guards/participant-session.guard';
import { PublicRegistrationsController } from '@/modules/registrations/controllers/public-registrations.controller';
import { QrPaymentsController } from '@/modules/registrations/controllers/qr-payments.controller';
import { SHARED_TRANSPORT } from '@/modules/registrations/domain/registration-needs';
import { QrPaymentsRepository } from '@/modules/registrations/repositories/qr-payments.repository';
import { RegistrationsRepository } from '@/modules/registrations/repositories/registrations.repository';
import { QrPaymentsService } from '@/modules/registrations/services/qr-payments.service';
import { RegistrationConfirmationService } from '@/modules/registrations/services/registration-confirmation.service';
import { RegistrationsService } from '@/modules/registrations/services/registrations.service';
import { RoomsRepository } from '@/modules/rooms/repositories/rooms.repository';
import { RoomsService } from '@/modules/rooms/services/rooms.service';
import { Config } from '@/shared/config/config.service';
import { confirmationProviders, Mailbox } from '@/testing/confirmation-mail';
import {
  createEvent,
  createOrganization,
  createRegistration,
} from '@/testing/factories';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';

jest.mock('@/core/email/render', () => ({
  renderEmail: (_template: unknown, props: object): Promise<string> =>
    Promise.resolve(JSON.stringify(props)),
}));

// The rate limits of the public requests (#559) through the HTTP API against
// a real database, switched on with short windows. Each test speaks from its
// own client IPs, given by `X-Forwarded-For` behind one trusted proxy, so the
// tests don't share counts. Two app instances share one database, as two
// backend instances would.
// Needs a migrated Postgres in DATABASE_URL: `pnpm backend test:db`.

const WINDOW_MS = 2000;

const apps: INestApplication[] = [];
const urls: string[] = [];
let prisma: PrismaService;
let confirmation: RegistrationConfirmationService;
const mailbox = new Mailbox();

const startInstance = async (): Promise<void> => {
  const moduleRef = await Test.createTestingModule({
    imports: [PrismaModule],
    controllers: [
      PublicRegistrationsController,
      ParticipantAccessController,
      QrPaymentsController,
    ],
    providers: [
      RegistrationsService,
      RegistrationsRepository,
      RoomsService,
      RoomsRepository,
      TermFeasibility,
      AccommodationEvaluationRepository,
      {
        provide: HardAttributeAnswers,
        useClass: RegistrationHardAttributeAnswers,
      },
      QrPaymentsService,
      QrPaymentsRepository,
      ParticipantSessionGuard,
      ...confirmationProviders(mailbox),
    ],
  })
    .overrideProvider(Config)
    .useValue({
      frontendUrl: 'http://app.test',
      nodeEnv: 'test',
      betterAuthSecret: 'rate-limit-test-secret',
      rateLimitEnabled: true,
      rateLimitRegistrationIpEvent: '2/2s',
      rateLimitRegistrationIp: '3/2s',
      rateLimitRegistrationEvent: '4/2s',
      rateLimitMagicLinkIp: '2/2s',
      rateLimitQrPaymentIp: '2/2s',
    })
    .compile();
  const app = moduleRef.createNestApplication();
  // The start-up wiring, as behind Coolify's Traefik.
  trustProxies(app, { hops: 1, rateLimitEnabled: true });
  await app.listen(0);
  apps.push(app);
  urls.push(await app.getUrl());
};

beforeAll(async () => {
  await startInstance();
  await startInstance();
  prisma = apps[0]!.get(PrismaService);
  confirmation = apps[0]!.get(RegistrationConfirmationService);
});

afterAll(() => Promise.all(apps.map((app) => app.close())));

beforeEach(async () => {
  await Promise.all(
    apps.map((app) => app.get(RegistrationConfirmationService).settle()),
  );
  mailbox.reset();
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Call = { status: number; body: any; retryAfter: string | null };

const post = async (
  path: string,
  ip: string,
  body: unknown,
  instance = 0,
): Promise<Call> => {
  const response = await fetch(`${urls[instance]}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': ip },
    body: JSON.stringify(body),
  });
  const text = await response.text();
  return {
    status: response.status,
    body: text ? JSON.parse(text) : null,
    retryAfter: response.headers.get('retry-after'),
  };
};

/** A client address no other test uses. */
const newIp = (): string =>
  `10.${[0, 0, 0].map(() => Math.floor(Math.random() * 250) + 1).join('.')}`;

const wait = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

const openEvent = async (): Promise<{
  publicId: string;
  eventId: string;
  termIds: string[];
}> => {
  const organization = await createOrganization(prisma);
  const { event, terms } = await createEvent(prisma, {
    organizationId: organization.id,
    status: 'open',
    terms: [
      {
        startDate: '2027-07-01',
        endDate: '2027-07-07',
        label: 'T1',
        priceMinor: 100_000,
      },
    ],
  });
  return {
    publicId: event.publicId,
    eventId: event.id,
    termIds: terms.map((term) => term.id),
  };
};

const form = (
  termIds: string[],
): { submissionKey: string; email: string; [field: string]: unknown } => ({
  submissionKey: randomUUID(),
  firstName: 'Jana',
  lastName: 'Nováková',
  email: `jana-${randomUUID().slice(0, 8)}@example.test`,
  phone: '+420 777 123 456',
  termIds,
  needs: SHARED_TRANSPORT,
});

const register = (
  publicId: string,
  ip: string,
  body: unknown,
  instance = 0,
): Promise<Call> =>
  post(`/public/events/${publicId}/registrations`, ip, body, instance);

const registrationsOf = (eventId: string): Promise<number> =>
  prisma.registration.count({ where: { eventId } });

const refused = {
  status: 429,
  body: {
    statusCode: 429,
    code: 'too_many_requests',
    message: TOO_MANY_REQUESTS_MESSAGE,
    retryAfterSeconds: expect.any(Number),
  },
};

describe('public registrations (#559)', () => {
  it('refuses the request over the limit before saving or sending anything, and says when to retry', async () => {
    const event = await openEvent();
    const ip = newIp();
    for (let i = 0; i < 2; i += 1) {
      expect(
        (await register(event.publicId, ip, form(event.termIds))).status,
      ).toBe(201);
    }
    const over = form(event.termIds);
    const third = await register(event.publicId, ip, over);
    expect(third).toMatchObject(refused);
    expect(Number(third.retryAfter)).toBeGreaterThanOrEqual(1);
    expect(Number(third.retryAfter)).toBeLessThanOrEqual(WINDOW_MS / 1000);
    expect(third.body.retryAfterSeconds).toBe(Number(third.retryAfter));

    await confirmation.settle();
    expect(await registrationsOf(event.eventId)).toBe(2);
    expect(
      await prisma.participantAccount.count({
        where: { email: over.email.toLowerCase() },
      }),
    ).toBe(0);
    expect(mailbox.sent.map((mail) => mail.to)).not.toContain(over.email);
    expect(mailbox.sent).toHaveLength(2);
  });

  it('still answers a repeat of a saved submission with its result over the limit', async () => {
    const event = await openEvent();
    const ip = newIp();
    const first = form(event.termIds);
    const saved = await register(event.publicId, ip, first);
    await register(event.publicId, ip, form(event.termIds));
    expect(
      (await register(event.publicId, ip, form(event.termIds))).status,
    ).toBe(429);

    const repeat = await register(event.publicId, ip, first);
    expect(repeat.status).toBe(200);
    expect(repeat.body.id).toBe(saved.body.id);
    expect(await registrationsOf(event.eventId)).toBe(2);
  });

  it('keeps the events apart, while the IP has its own limit across them', async () => {
    const [first, second] = [await openEvent(), await openEvent()];
    const ip = newIp();
    await register(first.publicId, ip, form(first.termIds));
    await register(first.publicId, ip, form(first.termIds));
    expect(
      (await register(first.publicId, ip, form(first.termIds))).status,
    ).toBe(429);
    // Another event still takes the IP's registrations, up to its own limit.
    expect(
      (await register(second.publicId, ip, form(second.termIds))).status,
    ).toBe(201);
    expect(
      (await register(second.publicId, ip, form(second.termIds))).status,
    ).toBe(429);
    // Other IPs are not limited by it.
    expect(
      (await register(first.publicId, newIp(), form(first.termIds))).status,
    ).toBe(201);
  });

  it('takes registrations again once the window has passed', async () => {
    const event = await openEvent();
    const ip = newIp();
    await register(event.publicId, ip, form(event.termIds));
    await register(event.publicId, ip, form(event.termIds));
    const refusedNow = await register(event.publicId, ip, form(event.termIds));
    expect(refusedNow.status).toBe(429);
    await wait(Number(refusedNow.retryAfter) * 1000 + 100);
    expect(
      (await register(event.publicId, ip, form(event.termIds))).status,
    ).toBe(201);
  });

  it('caps the event from all IPs together, and a refused request uses none of it', async () => {
    const event = await openEvent();
    const [a, b, c] = [newIp(), newIp(), newIp()];
    await register(event.publicId, a, form(event.termIds));
    await register(event.publicId, a, form(event.termIds));
    // Refused for the IP and event: it doesn't count towards the event.
    expect(
      (await register(event.publicId, a, form(event.termIds))).status,
    ).toBe(429);
    expect(
      (await register(event.publicId, b, form(event.termIds))).status,
    ).toBe(201);
    expect(
      (await register(event.publicId, b, form(event.termIds))).status,
    ).toBe(201);
    // The event's 4 are taken: a fresh IP waits too.
    expect(
      await register(event.publicId, c, form(event.termIds)),
    ).toMatchObject(refused);
    expect(await registrationsOf(event.eventId)).toBe(4);
  });

  it('lets two instances together accept no more than the limit', async () => {
    const event = await openEvent();
    const ip = newIp();
    const results = await Promise.all(
      [0, 1, 0, 1, 0, 1].map((instance) =>
        register(event.publicId, ip, form(event.termIds), instance),
      ),
    );
    expect(results.filter((result) => result.status === 201)).toHaveLength(2);
    expect(results.filter((result) => result.status === 429)).toHaveLength(4);
    expect(await registrationsOf(event.eventId)).toBe(2);
  });
});

describe('magic links (#559)', () => {
  const requestLink = (ip: string, email: string): Promise<Call> =>
    post('/participant/magic-links', ip, { email });

  it('limits the requests of an IP whatever the e-mail, and sends nothing over it', async () => {
    const event = await openEvent();
    const known = await createRegistration(prisma, {
      event: (await prisma.event.findUniqueOrThrow({
        where: { id: event.eventId },
      }))!,
      terms: [],
    });
    const ip = newIp();
    expect(await requestLink(ip, 'nobody@example.test')).toMatchObject({
      status: 200,
      body: { message: LINK_REQUESTED_MESSAGE },
    });
    expect((await requestLink(ip, 'nobody-else@example.test')).status).toBe(
      200,
    );
    // The same answer for a known and an unknown e-mail over the limit.
    expect(await requestLink(ip, known.email)).toMatchObject(refused);
    expect(await requestLink(ip, 'nobody@example.test')).toMatchObject(refused);
    expect(
      await prisma.participantMagicLink.count({
        where: { participantAccount: { email: known.email.toLowerCase() } },
      }),
    ).toBe(0);
    // Another IP asks for the known e-mail as before.
    expect((await requestLink(newIp(), known.email)).status).toBe(200);
  });
});

describe('QR payments (#559)', () => {
  const pay = (
    token: string,
    ip: string,
    submissionKey = randomUUID(),
  ): Promise<Call> =>
    post(`/public/payments/${token}`, ip, {
      submissionKey,
      amountMinor: 10_000,
    });

  it('limits the payments of an IP, and still answers a repeat of a saved one', async () => {
    const event = await openEvent();
    const registration = await createRegistration(prisma, {
      event: await prisma.event.findUniqueOrThrow({
        where: { id: event.eventId },
      }),
      terms: [
        {
          term: await prisma.eventTerm.findUniqueOrThrow({
            where: { id: event.termIds[0] },
          }),
          status: 'confirmed',
        },
      ],
    });
    const ip = newIp();
    const key = randomUUID();
    expect((await pay(registration.paymentToken, ip, key)).status).toBe(201);
    expect((await pay(registration.paymentToken, ip)).status).toBe(201);
    expect(await pay(registration.paymentToken, ip)).toMatchObject(refused);
    expect(await pay(registration.paymentToken, ip, key)).toMatchObject({
      status: 200,
      body: { paidMinor: 10_000 },
    });
    expect(
      await prisma.payment.count({
        where: { registrationId: registration.id },
      }),
    ).toBe(2);
  });
});

describe('the limiter outside production', () => {
  it('is off unless switched on', async () => {
    const limiter = new RateLimiter(prisma, {
      nodeEnv: 'test',
      rateLimitEnabled: false,
    } as unknown as Config);
    for (let i = 0; i < 20; i += 1) {
      await expect(limiter.magicLink('10.0.0.1')).resolves.toBeUndefined();
    }
  });
});
