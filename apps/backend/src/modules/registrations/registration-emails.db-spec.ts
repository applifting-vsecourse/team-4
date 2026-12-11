import { PrismaModule } from '@/core/prisma/prisma.module';
import { PrismaService } from '@/core/prisma/prisma.service';
import { RegistrationEmailsController } from '@/modules/registrations/controllers/registration-emails.controller';
import { RegistrationEmailsRepository } from '@/modules/registrations/repositories/registration-emails.repository';
import { RegistrationEmailsService } from '@/modules/registrations/services/registration-emails.service';
import {
  createEvent,
  createOrganization,
  createOrganizer,
  createRegistration,
} from '@/testing/factories';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';

// The e-mails of one registration for its organizer: scope and what leaves.
// Only the BetterAuth session is replaced: `x-test-user` names the caller.
// Needs a migrated Postgres in DATABASE_URL: `pnpm backend test:db`.

jest.mock('@/shared/auth/guards/authenticated-user.guard', () => ({
  AuthenticatedUserGuard: class {
    canActivate(context: {
      switchToHttp: () => {
        getRequest: () => {
          headers: Record<string, unknown>;
          session?: { user: { id: string } };
        };
      };
    }): boolean {
      const request = context.switchToHttp().getRequest();
      const id = request.headers['x-test-user'];
      if (typeof id !== 'string') return false;
      request.session = { user: { id } };
      return true;
    }
  },
}));

let app: INestApplication;
let baseUrl: string;
let prisma: PrismaService;

beforeAll(async () => {
  const moduleRef = await Test.createTestingModule({
    imports: [PrismaModule],
    controllers: [RegistrationEmailsController],
    providers: [RegistrationEmailsService, RegistrationEmailsRepository],
  }).compile();
  app = moduleRef.createNestApplication();
  await app.listen(0);
  baseUrl = await app.getUrl();
  prisma = app.get(PrismaService);
});

afterAll(() => app.close());

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Call = { status: number; body: any };

const get = async (userId: string | null, path: string): Promise<Call> => {
  const response = await fetch(`${baseUrl}/${path}`, {
    headers: userId ? { 'x-test-user': userId } : {},
  });
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null };
};

const setup = async () => {
  const organization = await createOrganization(prisma);
  const { event, terms } = await createEvent(prisma, {
    organizationId: organization.id,
    terms: [
      {
        startDate: '2027-07-01',
        endDate: '2027-07-07',
        label: 'T1',
        priceMinor: 100_000,
      },
    ],
  });
  const registration = await createRegistration(prisma, {
    event,
    terms: [{ term: terms[0], status: 'confirmed' }],
  });
  const path = `organizations/${organization.id}/events/${event.id}/registrations/${registration.id}/emails`;
  return { organization, event, registration, path };
};

describe('e-mails of a registration', () => {
  it('shows type, recipient, time, state and a failure code, and nothing more', async () => {
    const { organization, registration, path } = await setup();
    await prisma.emailDelivery.create({
      data: {
        type: 'registration_confirmation',
        status: 'failed',
        recipientEmail: registration.email,
        registrationId: registration.id,
        attempts: 5,
        errorCode: 'provider_unavailable',
        errorMessage: 'smtp said http://app/verify?token=SECRET123',
        payload: { health: 'alergie na arašídy' },
        providerMessageId: 'provider-internal-id',
      },
    });

    const result = await get(organization.ownerId, path);

    expect(result.status).toBe(200);
    expect(result.body.emails).toEqual([
      {
        id: expect.any(String),
        type: 'registration_confirmation',
        recipientEmail: registration.email,
        status: 'failed',
        attempts: 5,
        createdAt: expect.any(String),
        updatedAt: expect.any(String),
        nextAttemptAt: null,
        failureCode: 'provider_unavailable',
      },
    ]);
    const text = JSON.stringify(result.body);
    expect(text).not.toContain('SECRET123');
    expect(text).not.toContain('arašíd');
    expect(text).not.toContain('provider-internal-id');
  });

  it('is empty for a registration without messages', async () => {
    const { organization, path } = await setup();

    expect((await get(organization.ownerId, path)).body).toEqual({
      emails: [],
    });
  });

  it('hides a foreign registration, a foreign event and a visitor', async () => {
    const mine = await setup();
    const other = await setup();
    const stranger = await createOrganizer(prisma);

    expect((await get(stranger.id, mine.path)).status).toBe(404);
    expect((await get(null, mine.path)).status).toBe(403);
    // The registration of another event under my event.
    const crossed = `organizations/${mine.organization.id}/events/${mine.event.id}/registrations/${other.registration.id}/emails`;
    expect((await get(mine.organization.ownerId, crossed)).status).toBe(404);
  });
});
