// Where `pnpm backend test:db` writes (#396). Locally the specs get their own
// database next to the dev one, so the running dev server never sees their
// events and evaluations. CI names its database explicitly.

/** The database the specs use: TEST_DATABASE_URL, or DATABASE_URL's with `_test`. */
export function testDatabaseUrl(env) {
  if (env.TEST_DATABASE_URL) return env.TEST_DATABASE_URL;
  if (!env.DATABASE_URL)
    throw new Error(
      'DATABASE_URL is not set: run `pnpm env:check` to create apps/backend/.env',
    );
  const url = new URL(env.DATABASE_URL);
  const name = decodeURIComponent(url.pathname.slice(1));
  if (!name) throw new Error('DATABASE_URL names no database');
  url.pathname = `/${encodeURIComponent(`${name}_test`)}`;
  return url.toString();
}

/** The URL without its password, for the log. */
export function describeUrl(value) {
  const url = new URL(value);
  if (url.password) url.password = '***';
  return url.toString();
}
