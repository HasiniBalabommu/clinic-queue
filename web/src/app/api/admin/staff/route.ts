import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { clinics, db, staff as staffTable } from '@/db';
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
  if (!s) throw new AppError(409, 'email_used', 'This email is already a staff member.');
  await log(staff.clinicId, staffName(staff), 'added staff', `${s.name} (${s.role})`);
});
export const PATCH = api({ who: ['admin'], body: z.object({ id: uuid, active: z.boolean() }) }, async ({ staff, body }) => {
  await noDemo(staff.clinicId);
  if (body.id === staff.id) throw new AppError(409, 'self', 'You cannot switch off your own access.');
  const [s] = await db.update(staffTable).set({ active: body.active }).where(and(eq(staffTable.id, body.id), eq(staffTable.clinicId, staff.clinicId))).returning();
  if (!s) throw notFound();
  await log(staff.clinicId, staffName(staff), body.active ? 'switched on staff' : 'switched off staff', s.name);
});
