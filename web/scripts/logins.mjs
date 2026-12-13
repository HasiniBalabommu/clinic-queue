// Makes the clinic's first logins: owner, reception and doctor.
//   npm run logins
// The passwords go to a text file OUTSIDE the project. The project itself gets only scrypt hashes, which cannot be turned back into passwords.
// Nothing is printed, and existing files are never overwritten.
import { hashPassword } from 'better-auth/crypto';
import { existsSync, writeFileSync } from 'node:fs';
import { randomInt } from 'node:crypto';
import { resolve } from 'node:path';

const LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789';
const strong = () => Array.from({ length: 4 }, () => Array.from({ length: 4 }, () => LETTERS[randomInt(LETTERS.length)]).join('')).join('-'); // about 79 bits
export async function makeLogins(hashFile, textFile, site) {
  for (const f of [hashFile, textFile]) if (existsSync(f)) throw new Error(`${f} already exists. To change a password, use Clinic settings on the site.`);
  const list = [['owner', 'Clinic owner', 'admin'], ['reception', 'Reception', 'reception'], ['doctor', 'Doctor', 'doctor']].map(([username, name, role]) => ({ username, name, role, password: strong() }));
  writeFileSync(textFile, `Clinic logins for ${site}/clinic/login\n\n` + list.map(l => `${l.name}\n  Username: ${l.username}\n  Password: ${l.password}\n`).join('\n') + '\nKeep this file private. Do not put it on GitHub or in a chat.\nThe owner can change these passwords in Clinic settings.\n');
  writeFileSync(hashFile, JSON.stringify(await Promise.all(list.map(async ({ password, ...l }) => ({ ...l, hash: await hashPassword(password) }))), null, 2) + '\n');
}
if (process.argv[1]?.endsWith('logins.mjs')) {
  const [hashFile = 'scripts/first-logins.json', textFile = '../../clinic-logins.txt', site = 'your site'] = process.argv.slice(2);
  try { await makeLogins(hashFile, textFile, site); console.log('Saved the passwords in ' + resolve(textFile)); } catch (e) { console.error(e.message); process.exit(1); }
}
