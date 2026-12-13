// Tests run on a real PostgreSQL server, made fresh in a temporary folder each time.
import EmbeddedPostgres from 'embedded-postgres';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { randomBytes } from 'node:crypto';
import { rmSync } from 'node:fs';

export default async function () {
  const port = 54331, dir = '.data/test';
  rmSync(dir, { recursive: true, force: true });
  const pg = new EmbeddedPostgres({ databaseDir: dir, user: 'postgres', password: 'postgres', port, persistent: false, initdbFlags: ['--encoding=UTF8', '--locale=C'], onLog: () => {}, onError: () => {} });
  await pg.initialise(); await pg.start(); await pg.createDatabase('test');
  process.env.DATABASE_URL = `postgres://postgres:postgres@127.0.0.1:${port}/test`;
  process.env.DB_POOL = '20';
  process.env.DATA_KEY = randomBytes(32).toString('base64');
  process.env.BETTER_AUTH_SECRET = randomBytes(32).toString('hex');
  process.env.BETTER_AUTH_URL = 'http://localhost:3000';
  const db = drizzle(process.env.DATABASE_URL);
  await migrate(db, { migrationsFolder: 'drizzle' });
  await (db.$client as any).end();
  return () => pg.stop();
}
