import { asc, and, eq } from 'drizzle-orm';
import { appointments, clinics, daySessions, db } from '@/db';
import { api, mainClinic } from '@/lib/api';
import { whoIs } from '@/lib/api';
import { istNow } from '@/lib/time';

/** Waiting-room screen. Public, so token numbers only. Staff see their own clinic's board. */
export const GET = api({ who: 'anyone' }, async ({ req }) => {
  const me = await whoIs(req.headers), t = istNow();
  const c = me?.staff ? (await db.select().from(clinics).where(eq(clinics.id, me.staff.clinicId)))[0] : await mainClinic();
  const list = await db.select().from(daySessions).where(and(eq(daySessions.clinicId, c.id), eq(daySessions.day, t.day))).orderBy(asc(daySessions.fromMin));
  const s = list.find(x => t.min <= x.toMin) ?? list.at(-1);
  const rows = s ? await db.select({ token: appointments.token, status: appointments.status }).from(appointments).where(eq(appointments.sessionId, s.id)).orderBy(asc(appointments.token)) : [];
  return { clinic: c.name, current: rows.find(r => r.status === 'with_doctor')?.token ?? null, next: rows.filter(r => r.status === 'arrived').map(r => r.token).slice(0, 6), waiting: rows.filter(r => r.status === 'booked' || r.status === 'arrived').length, delay: s?.delayMinutes ?? 0 };
});
