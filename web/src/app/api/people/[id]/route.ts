import { and, eq } from 'drizzle-orm';
import { appointments, db, patients } from '@/db';
import { api, isUuid } from '@/lib/api';
import { AppError, notFound } from '@/lib/errors';
import { ACTIVE } from '@/lib/queue';

export const DELETE = api({ who: 'patient' }, async ({ me, params }) => {
  if (!isUuid(params.id)) throw notFound();
  const [p] = await db.select().from(patients).where(and(eq(patients.id, params.id), eq(patients.userId, me.id)));
  if (!p || p.relation === 'self') throw notFound();
  const visits = await db.select({ status: appointments.status }).from(appointments).where(eq(appointments.patientId, p.id));
  if (visits.some(v => ACTIVE.includes(v.status))) throw new AppError(409, 'has_token', 'This person has an open token. Cancel it first.', 'इनका टोकन चालू है। पहले उसे रद्द करें।');
  if (visits.length) await db.update(patients).set({ archived: true }).where(eq(patients.id, p.id));
  else await db.delete(patients).where(eq(patients.id, p.id));
});
