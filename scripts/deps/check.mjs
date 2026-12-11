// Fails when a dependency family resolves to incompatible versions.
// Usage: node scripts/deps/check.mjs [path/to/pnpm-lock.yaml]
import { readFileSync } from 'node:fs';
import { families } from './families.mjs';
import { checkFamilies, parseLockfile } from './lib.mjs';

const lockfile =
  process.argv[2] ?? new URL('../../pnpm-lock.yaml', import.meta.url);
const problems = checkFamilies(
  families,
  parseLockfile(readFileSync(lockfile, 'utf8')),
);

if (problems.length > 0) {
  console.error(problems.join('\n'));
  console.error(
    '\nMove the whole family together: docs/dependency-families.md',
  );
  process.exit(1);
}
console.log(
  `Dependency families aligned: ${families.map((f) => f.name).join(', ')}`,
);
