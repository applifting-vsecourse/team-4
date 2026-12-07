import { localSprint5Target } from './sprint5-target';

describe('local Sprint 5 seed target', () => {
  const env = {
    NODE_ENV: 'development',
    DATABASE_URL: 'postgresql://dev:secret@localhost:5433/akcio',
  };

  it.each(['localhost', '127.0.0.1', '[::1]'])(
    'accepts the local PostgreSQL host %s',
    (host) => {
      expect(
        localSprint5Target({
          ...env,
          DATABASE_URL: `postgres://dev:secret@${host}:5433/akcio?schema=public`,
        }),
      ).toEqual({ database: 'akcio', user: 'dev' });
    },
  );

  it.each([undefined, 'production', 'staging'])(
    'refuses NODE_ENV=%s before connecting',
    (NODE_ENV) => {
      expect(() => localSprint5Target({ ...env, NODE_ENV })).toThrow();
    },
  );

  it.each([
    'postgres://dev:secret@shared-postgres/akcio',
    'postgres://dev:secret@10.0.1.7/akcio',
    'postgres://dev:secret@localhost/team_4',
    'postgres://dev:secret@localhost/%74eam_4',
    'postgres://dev:secret@localhost/TEAM_4',
    'postgres://dev:secret@localhost/akcio?host=shared-postgres',
    'postgres://dev:secret@localhost/akcio?schema=private',
    'postgres://dev:secret@localhost/',
    'https://dev:secret@localhost/akcio',
    undefined,
  ])('refuses an unsafe or incomplete connection URL %#', (DATABASE_URL) => {
    expect(() => localSprint5Target({ ...env, DATABASE_URL })).toThrow();
  });
});
