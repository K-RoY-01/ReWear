import { execSync } from 'node:child_process';

/**
 * Prepares the isolated test database once per run, so the tests exercise the
 * real migrations rather than a hand-built schema.
 */
export default function setup() {
  const databaseUrl =
    process.env.TEST_DATABASE_URL ??
    'postgresql://rewear:rewear@127.0.0.1:5432/rewear_test';

  execSync('npx prisma migrate deploy', {
    stdio: 'ignore',
    env: { ...process.env, DATABASE_URL: databaseUrl },
  });
}
