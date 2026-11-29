// Guards the destructive build script (DROP TABLE ...) from running against
// the production database, and tests from running against dev/prod.

// Compare host/port/database only, so differing credentials or query strings
// in two URLs for the same database still match.
const databaseIdentity = (url) => {
  try {
    const parsed = new URL(url);
    return `${parsed.hostname}:${parsed.port || '5432'}${parsed.pathname}`.toLowerCase();
  } catch {
    return String(url).trim();
  }
};

const assertSafeTarget = (targetUrl, env = process.env) => {
  if (env.ALLOW_PROD_DB_RESET === 'true') return;

  const protectedUrls = [env.PROD_DATABASE_URL, env.DATABASE_URL];
  if (env.NODE_ENV === 'test') {
    protectedUrls.push(env.DEV_DATABASE_URL, env.DB_URL);
  }

  const target = databaseIdentity(targetUrl);
  const clash = protectedUrls
    .filter(Boolean)
    .some((url) => databaseIdentity(url) === target);

  if (clash) {
    throw new Error(
      env.NODE_ENV === 'test'
        ? 'Refusing to rebuild: the test database is the same as the dev/production database. Set TEST_DATABASE_URL to a disposable database.'
        : 'Refusing to rebuild: the target database is the production database (DEV_DATABASE_URL matches PROD_DATABASE_URL/DATABASE_URL). Point DEV_DATABASE_URL at a separate database, or set ALLOW_PROD_DB_RESET=true to intentionally wipe production.',
    );
  }
};

module.exports = { assertSafeTarget, databaseIdentity };
