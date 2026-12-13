import { hashPassword } from 'better-auth/crypto';
import { eq } from 'drizzle-orm';
import { randomInt, randomUUID } from 'node:crypto';
import { account, db, session, user, type Tx } from '@/db';

/** Clinic staff log in with a username. Inside it is stored as an address nobody can own, so it never mixes with a patient's email. */
export const STAFF_MAIL = '@clinic.invalid';
export const usernameOf = (email: string) => email.endsWith(STAFF_MAIL) ? email.slice(0, -STAFF_MAIL.length) : '';

/** Adds a person who can log in. The password is kept only as a scrypt hash. */
export async function addLogin(tx: Tx, p: { email: string; name: string; hash: string }) {
  const id = randomUUID();
  await tx.insert(user).values({ id, email: p.email, name: p.name });
  await tx.insert(account).values({ id: randomUUID(), accountId: id, providerId: 'credential', userId: id, password: p.hash });
  return id;
}
/** Changes a password and logs that person out everywhere. */
export async function setPassword(userId: string, password: string) {
  const hash = await hashPassword(password);
  await db.transaction(async tx => {
    await tx.update(account).set({ password: hash, updatedAt: new Date() }).where(eq(account.userId, userId));
    await tx.delete(session).where(eq(session.userId, userId));
  });
}
const LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789'; // no letters that look alike
export const newPassword = (groups = 3) => Array.from({ length: groups }, () => Array.from({ length: 4 }, () => LETTERS[randomInt(LETTERS.length)]).join('')).join('-');
