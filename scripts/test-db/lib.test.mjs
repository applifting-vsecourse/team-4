import test from 'node:test';
import assert from 'node:assert/strict';
import { describeUrl, testDatabaseUrl } from './lib.mjs';

const DEV = 'postgresql://akcio:akcio@localhost:5433/akcio';

test('locally the specs use their own database beside the dev one', () => {
  assert.equal(
    testDatabaseUrl({ DATABASE_URL: DEV }),
    'postgresql://akcio:akcio@localhost:5433/akcio_test',
  );
});

test('the connection options stay', () => {
  assert.equal(
    testDatabaseUrl({ DATABASE_URL: `${DEV}?schema=public&sslmode=disable` }),
    'postgresql://akcio:akcio@localhost:5433/akcio_test?schema=public&sslmode=disable',
  );
});

test('an explicit test database wins, as in CI', () => {
  const ci = 'postgresql://akcio:akcio@localhost:5432/akcio_ci';
  assert.equal(
    testDatabaseUrl({ DATABASE_URL: ci, TEST_DATABASE_URL: ci }),
    ci,
  );
});

test('without a database it says how to get one', () => {
  assert.throws(() => testDatabaseUrl({}), /pnpm env:check/);
  assert.throws(
    () => testDatabaseUrl({ DATABASE_URL: 'postgresql://localhost:5433' }),
    /names no database/,
  );
});

test('the log hides the password', () => {
  assert.equal(describeUrl(DEV), 'postgresql://akcio:***@localhost:5433/akcio');
});
