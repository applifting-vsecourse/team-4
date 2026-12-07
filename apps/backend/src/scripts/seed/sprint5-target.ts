/** Fail before opening a connection, even if a stage URL is supplied by mistake. */
export const localSprint5Target = (
  env: NodeJS.ProcessEnv,
): { database: string; user: string } => {
  if (!['development', 'test'].includes(env.NODE_ENV ?? '')) {
    throw new Error(
      'Sprint 5 local seed requires NODE_ENV=development or test.',
    );
  }
  if (!env.DATABASE_URL) {
    throw new Error('Missing DATABASE_URL. Prepare apps/backend/.env first.');
  }
  const url = new URL(env.DATABASE_URL);
  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  ) {
    throw new Error(
      'Sprint 5 local seed accepts only a loopback PostgreSQL URL.',
    );
  }
  // Connection-string parameters can override the host in PostgreSQL drivers.
  for (const [key, value] of url.searchParams) {
    if (key !== 'schema' || value !== 'public') {
      throw new Error('Local seed accepts only schema=public URL parameters.');
    }
  }
  const database = decodeURIComponent(url.pathname.slice(1));
  const user = decodeURIComponent(url.username);
  if (!database || !user || database.toLowerCase() === 'team_4') {
    throw new Error('Specify a local database and user; team_4 is forbidden.');
  }
  return { database, user };
};
