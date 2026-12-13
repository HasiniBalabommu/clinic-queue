// The real production build, on a fresh PostgreSQL, with its own clinic logins.
import EmbeddedPostgres from 'embedded-postgres';
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import pgc from 'pg';
import { makeKeys } from '../../scripts/keys.mjs';
import { makeLogins } from '../../scripts/logins.mjs';

const dir = '.data/e2e'; rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
const pg = new EmbeddedPostgres({ databaseDir: dir + '/pg', user: 'postgres', password: 'postgres', port: 54332, persistent: false, initdbFlags: ['--encoding=UTF8', '--locale=C'], onLog: () => {}, onError: () => {} });
await pg.initialise(); await pg.start(); await pg.createDatabase('e2e');

const url = 'postgres://postgres:postgres@127.0.0.1:54332/e2e';
const env = {
  ...process.env, ...makeKeys(), CRON_SECRET: 'e2e-cron-secret', DATABASE_URL: url, BETTER_AUTH_URL: 'http://localhost:3100', LOGINS_FILE: dir + '/first-logins.json',
  NODE_ENV: 'production'
};
await makeLogins(env.LOGINS_FILE, dir + '/clinic-logins.txt', 'http://localhost:3100');
if (spawnSync(process.execPath, ['node_modules/tsx/dist/cli.mjs', 'scripts/migrate.ts'], { env, stdio: 'inherit' }).status) process.exit(1);
const c = new pgc.Client(url); await c.connect();
await c.query(`update clinics set hours = '[{"days":[0,1,2,3,4,5,6],"from":"00:00","to":"23:59"}]'`);
const next = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', '3100'], { env, stdio: ['ignore', 'pipe', 'pipe'] });
let logs = ''; for (const s of [next.stdout, next.stderr]) s.on('data', d => { logs += d; process.stdout.write(d); });

createServer(async (q, r) => {
  const u = new URL(q.url, 'http://x');
  if (u.pathname === '/ready') { const ok = await fetch('http://localhost:3100/api/board').then(x => x.ok).catch(() => false); r.statusCode = ok ? 200 : 503; return r.end(); }
  if (u.pathname === '/logs') return r.end(logs);
  if (u.pathname === '/dump') { const t = {}; for (const n of ['appointments', 'profiles', 'prescriptions', 'account', 'user', 'audit_log', 'limits', 'notifications']) t[n] = (await c.query(`select * from "${n}"`)).rows; return r.end(JSON.stringify(t, (_, v) => v?.type === 'Buffer' ? Buffer.from(v.data).toString('latin1') : v)); }
  r.statusCode = 404; r.end();
}).listen(3199);
const stop = async () => { next.kill(); await c.end().catch(() => {}); await pg.stop().catch(() => {}); process.exit(0); };
process.on('SIGINT', stop); process.on('SIGTERM', stop);
