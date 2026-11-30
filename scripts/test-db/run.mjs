// `pnpm backend test:db`: prepares the specs' database and runs them against
// it (#396). The database is created and migrated when needed; arguments go to
// Jest, e.g. a spec path or `--passWithNoTests=false`.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';
import { describeUrl, testDatabaseUrl } from './lib.mjs';

const backend = join(
  dirname(fileURLToPath(import.meta.url)),
  '../../apps/backend',
);
const envFile = join(backend, '.env');
// The process environment wins over the file, as with dotenv (CI sets it).
const env = {
  ...(existsSync(envFile) ? parseEnv(readFileSync(envFile, 'utf8')) : {}),
  ...process.env,
};
const url = testDatabaseUrl(env);
const testEnv = { ...env, DATABASE_URL: url };
console.log(`test:db → ${describeUrl(url)}`);

// Creates the database when it is missing and applies pending migrations.
const migrate = spawnSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], {
  cwd: backend,
  env: testEnv,
  encoding: 'utf8',
});
if (migrate.status !== 0) {
  process.stderr.write(migrate.stdout ?? '');
  process.stderr.write(migrate.stderr ?? '');
  console.error('test:db: preparing the test database failed');
  process.exit(migrate.status ?? 1);
}

const jest = spawnSync(
  process.execPath,
  [
    '--experimental-vm-modules',
    './node_modules/jest/bin/jest.js',
    '--testRegex',
    '\\.db-spec\\.ts$',
    '--runInBand',
    ...process.argv.slice(2),
  ],
  { cwd: backend, env: testEnv, stdio: 'inherit' },
);
process.exit(jest.status ?? 1);
