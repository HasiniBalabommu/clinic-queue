import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { clinics, db, profiles, staff as staffTable, user } from '@/db';
import { api, log, staffName } from '@/lib/api';
import { AppError, notFound } from '@/lib/errors';
import { staffForm, uuid } from '@/lib/forms';

const noDemo = async (clinicId: string) => {
  const [c] = await db.select().from(clinics).where(eq(clinics.id, clinicId));
  if (c.isDemo) throw new AppError(403, 'demo', 'Staff changes are switched off in the demo.');
};
export const POST = api({ who: ['admin'], body: staffForm }, async ({ staff, body }) => {
  await noDemo(staff.clinicId);
  const [s] = await db.insert(staffTable).values({ clinicId: staff.clinicId, ...body }).onConflictDoNothing().returning();
  if (!s) throw new AppError(409, 'email_used', 'This email is already on the staff list or waiting for approval.');
  await log(staff.clinicId, staffName(staff), 'added staff', `${s.name} (${s.role})`);
});
export const PATCH = api({ who: ['admin'], body: z.object({ id: uuid, active: z.boolean() }) }, async ({ staff, body }) => {
  await noDemo(staff.clinicId);
  if (body.id === staff.id) throw new AppError(409, 'self', 'You cannot switch off your own access.');
  const [was] = await db.select({ pending: staffTable.pending, patient: profiles.userId }).from(staffTable).leftJoin(user, eq(user.email, staffTable.email)).leftJoin(profiles, eq(profiles.userId, user.id))
    .where(and(eq(staffTable.id, body.id), eq(staffTable.clinicId, staff.clinicId)));
  if (!was) throw notFound();
  if (was.pending && was.patient) throw new AppError(409, 'is_patient', 'This email is a patient account. Ask them to use a different email for work.');
  const [s] = await db.update(staffTable).set({ active: body.active, pending: false }).where(and(eq(staffTable.id, body.id), eq(staffTable.clinicId, staff.clinicId))).returning();
  if (!s) throw notFound();
  await log(staff.clinicId, staffName(staff), was.pending && body.active ? 'approved staff' : body.active ? 'switched on staff' : 'switched off staff', `${s.name} (${s.role})`);
});
/** Turns down a request to join. People who already work here are switched off instead, never erased. */
export const DELETE = api({ who: ['admin'], body: z.object({ id: uuid }) }, async ({ staff, body }) => {
  const [s] = await db.delete(staffTable).where(and(eq(staffTable.id, body.id), eq(staffTable.clinicId, staff.clinicId), eq(staffTable.pending, true))).returning();
  if (!s) throw notFound();
  await log(staff.clinicId, staffName(staff), 'turned down a staff request', `${s.name} (${s.role})`);
});
