// The real production build, on a fresh PostgreSQL, with a small local mail server that catches login codes.
import EmbeddedPostgres from 'embedded-postgres';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { createServer as netServer } from 'node:net';
import tls from 'node:tls';
import pgc from 'pg';
import { makeKeys } from '../../scripts/keys.mjs';

const dir = '.data/e2e'; rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
const pg = new EmbeddedPostgres({ databaseDir: dir + '/pg', user: 'postgres', password: 'postgres', port: 54332, persistent: false, initdbFlags: ['--encoding=UTF8', '--locale=C'], onLog: () => {}, onError: () => {} });
await pg.initialise(); await pg.start(); await pg.createDatabase('e2e');

const gitSsl = 'C:/Program Files/Git/usr/bin/openssl.exe', ssl = existsSync(gitSsl) ? gitSsl : 'openssl';
execFileSync(ssl, ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost', '-keyout', dir + '/key.pem', '-out', dir + '/cert.pem'], { stdio: 'ignore' });
const mails = [];
const keys = { key: readFileSync(dir + '/key.pem'), cert: readFileSync(dir + '/cert.pem') };
/** Speaks like Gmail's port 587: plain first, then switches to encryption before any login. */
function talk(s, secure) {
  let buf = '', body = null, to = ''; s.on('error', () => {});
  const hear = d => {
    buf += d;
    for (let i; (i = buf.indexOf('\r\n')) >= 0;) {
      const l = buf.slice(0, i); buf = buf.slice(i + 2);
      if (body !== null) { if (l === '.') { if (to.startsWith('broken')) s.write('550 no\r\n'); else { mails.push({ to, body }); s.write('250 ok\r\n'); } body = null; } else body += l + '\n'; continue; }
      const c = l.slice(0, 4).toUpperCase();
      if (c === 'EHLO') s.write(secure ? '250-test\r\n250 AUTH PLAIN\r\n' : '250-test\r\n250 STARTTLS\r\n');
      else if (c === 'STAR') { s.off('data', hear); s.write('220 go\r\n'); return talk(new tls.TLSSocket(s, { isServer: true, ...keys }), true); }
      else if (c === 'AUTH') s.write('235 ok\r\n');
      else if (c === 'RCPT') { to = l.match(/<(.+?)>/)[1]; s.write('250 ok\r\n'); }
      else if (c === 'DATA') { body = ''; s.write('354 go\r\n'); } else if (c === 'QUIT') { s.write('221 bye\r\n'); s.end(); } else s.write('250 ok\r\n');
    }
  };
  s.on('data', hear);
}
netServer(s => { s.write('220 test\r\n'); talk(s, false); }).listen(2587);

const url = 'postgres://postgres:postgres@127.0.0.1:54332/e2e';
const env = {
  ...process.env, ...makeKeys(), CRON_SECRET: 'e2e-cron-secret', DATABASE_URL: url, BETTER_AUTH_URL: 'http://localhost:3100', ADMIN_EMAIL: 'owner@test.dev',
  SMTP_HOST: 'localhost', SMTP_PORT: '2587', SMTP_USER: 'u', SMTP_PASS: 'p', MAIL_FROM: 'clinic@test.dev', NODE_EXTRA_CA_CERTS: dir + '/cert.pem', NODE_ENV: 'production'
};
if (spawnSync(process.execPath, ['node_modules/tsx/dist/cli.mjs', 'scripts/migrate.ts'], { env, stdio: 'inherit' }).status) process.exit(1);
const c = new pgc.Client(url); await c.connect();
await c.query(`update clinics set hours = '[{"days":[0,1,2,3,4,5,6],"from":"00:00","to":"23:59"}]'`);
const next = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', '3100'], { env, stdio: ['ignore', 'pipe', 'pipe'] });
let logs = ''; for (const s of [next.stdout, next.stderr]) s.on('data', d => { logs += d; process.stdout.write(d); });

createServer(async (q, r) => {
  const u = new URL(q.url, 'http://x');
  if (u.pathname === '/ready') { const ok = await fetch('http://localhost:3100/api/board').then(x => x.ok).catch(() => false); r.statusCode = ok ? 200 : 503; return r.end(); }
  if (u.pathname === '/code') { const m = mails.filter(m => m.to === u.searchParams.get('to')).at(-1); return r.end(m?.body.match(/code is (\d{6})/)?.[1] ?? ''); }
  if (u.pathname === '/logs') return r.end(logs);
  if (u.pathname === '/dump') { const t = {}; for (const n of ['appointments', 'profiles', 'prescriptions', 'verification', 'audit_log', 'limits', 'notifications']) t[n] = (await c.query(`select * from ${n}`)).rows; return r.end(JSON.stringify(t, (_, v) => v?.type === 'Buffer' ? Buffer.from(v.data).toString('latin1') : v)); }
  r.statusCode = 404; r.end();
}).listen(3199);
const stop = async () => { next.kill(); await c.end().catch(() => {}); await pg.stop().catch(() => {}); process.exit(0); };
process.on('SIGINT', stop); process.on('SIGTERM', stop);
