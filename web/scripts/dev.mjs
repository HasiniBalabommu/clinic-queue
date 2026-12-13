// One command for working on this PC: makes test keys, starts a real PostgreSQL, updates the tables, starts the site.
import EmbeddedPostgres from 'embedded-postgres';
import { existsSync, writeFileSync } from 'node:fs';
import { spawn, spawnSync } from 'node:child_process';
import { makeKeys } from './keys.mjs';
import { makeLogins } from './logins.mjs';

const port = Number(process.env.PORT || 3000), dbPort = Number(process.env.DB_PORT || 54329);
if (!existsSync('.env.local')) {
  const env = { DATABASE_URL: `postgres://postgres:postgres@127.0.0.1:${dbPort}/clinic`, BETTER_AUTH_URL: `http://localhost:${port}`, ...makeKeys() };
  writeFileSync('.env.local', '# Test settings for this PC only. Never use these on a live site.\n' + Object.entries(env).map(([k, v]) => `${k}=${v}`).join('\n') + '\n');
  console.log('Created .env.local with test keys');
}
const pg = new EmbeddedPostgres({ databaseDir: '.data/pg', user: 'postgres', password: 'postgres', port: dbPort, persistent: true, initdbFlags: ['--encoding=UTF8', '--locale=C'], onLog: () => {}, onError: () => {} });
if (!existsSync('.data/pg/PG_VERSION')) await pg.initialise();
await pg.start();
try { await pg.createDatabase('clinic'); } catch {}
// logins for this PC only, apart from the live site's
if (!existsSync('.data/clinic-logins.txt')) { await makeLogins('.data/first-logins.json', '.data/clinic-logins.txt', `http://localhost:${port}`); console.log('Clinic logins for this PC are in .data/clinic-logins.txt'); }
const run = (args, opts = {}) => [process.execPath, args, { stdio: 'inherit', ...opts }];
const m = spawnSync(...run(['--env-file=.env.local', 'node_modules/tsx/dist/cli.mjs', 'scripts/migrate.ts'], { env: { ...process.env, LOGINS_FILE: '.data/first-logins.json' } }));
if (m.status) { await pg.stop(); process.exit(1); }
const next = spawn(...run(['node_modules/next/dist/bin/next', 'dev', '-p', String(port)]));
let closing = false;
const stop = async () => { if (closing) return; closing = true; next.kill(); await pg.stop().catch(() => {}); process.exit(0); };
process.on('SIGINT', stop); process.on('SIGTERM', stop); next.on('exit', stop);
