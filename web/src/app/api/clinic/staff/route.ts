import { hashPassword } from 'better-auth/crypto';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { clinics, db, session, staff as staffTable } from '@/db';
import { addLogin, setPassword, STAFF_MAIL } from '@/lib/accounts';
import { api, log, staffName } from '@/lib/api';
import { AppError, notFound } from '@/lib/errors';
import { password, staffForm, uuid } from '@/lib/forms';
import { brokeRule } from '@/lib/queue';

const noDemo = async (clinicId: string) => {
  const [c] = await db.select().from(clinics).where(eq(clinics.id, clinicId));
  if (c.isDemo) throw new AppError(403, 'demo', 'Staff changes are switched off in the demo.', 'डेमो में स्टाफ़ बदलना बंद है।');
};
export const POST = api({ who: ['doctor'], body: staffForm }, async ({ staff, body: b }) => {
  await noDemo(staff.clinicId);
  const hash = await hashPassword(b.password);
  try {
    await db.transaction(async tx => {
      const userId = await addLogin(tx, { email: b.username + STAFF_MAIL, name: b.name, hash });
      await tx.insert(staffTable).values({ clinicId: staff.clinicId, userId, name: b.name, role: b.role, regNo: b.regNo });
    });
  } catch (e) {
    if (brokeRule(e, 'user_email_unique')) throw new AppError(409, 'username_used', 'This username is already taken.', 'यह यूज़रनेम पहले से लिया हुआ है।');
    throw e;
  }
  await log(staff.clinicId, staffName(staff), 'added staff', `${b.name} (${b.role})`);
});
/** Switches a staff login on or off, or gives it a new password. Either way its open screens are logged out. */
export const PATCH = api({ who: ['doctor'], body: z.union([z.object({ id: uuid, password }), z.object({ id: uuid, active: z.boolean() })]) }, async ({ staff, body }) => {
  await noDemo(staff.clinicId);
  const [s] = await db.select().from(staffTable).where(and(eq(staffTable.id, body.id), eq(staffTable.clinicId, staff.clinicId)));
  if (!s) throw notFound();
  if ('password' in body) {
    await setPassword(s.userId, body.password);
    return void await log(staff.clinicId, staffName(staff), 'changed a staff password', s.name);
  }
  if (s.id === staff.id) throw new AppError(409, 'self', 'You cannot switch off your own access.', 'आप अपनी पहुँच बंद नहीं कर सकते।');
  await db.update(staffTable).set({ active: body.active }).where(eq(staffTable.id, s.id));
  if (!body.active) await db.delete(session).where(eq(session.userId, s.userId));
  await log(staff.clinicId, staffName(staff), body.active ? 'switched on staff' : 'switched off staff', s.name);
});
