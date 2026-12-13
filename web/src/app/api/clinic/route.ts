import { and, asc, desc, eq, isNotNull } from 'drizzle-orm';
import { appointments, auditLog, clinics, daySessions, db, patients, profiles, staff as staffTable, user } from '@/db';
import { api, log, staffName } from '@/lib/api';
import { usernameOf } from '@/lib/accounts';
import { open } from '@/lib/crypto';
import { clinicForm } from '@/lib/forms';
import { istNow } from '@/lib/time';
import { travelMinutes, type Point } from '@/lib/travel';

export const GET = api({ who: ['doctor'] }, async ({ staff }) => {
  const [c] = await db.select().from(clinics).where(eq(clinics.id, staff.clinicId));
  const people = await db.select({ id: staffTable.id, name: staffTable.name, email: user.email, role: staffTable.role, regNo: staffTable.regNo, active: staffTable.active }).from(staffTable).innerJoin(user, eq(user.id, staffTable.userId)).where(eq(staffTable.clinicId, c.id)).orderBy(asc(staffTable.createdAt));
  const today = await db.select({ status: appointments.status, startedAt: appointments.startedAt, endedAt: appointments.endedAt, arrivedAt: appointments.arrivedAt }).from(appointments)
    .innerJoin(daySessions, eq(daySessions.id, appointments.sessionId)).where(and(eq(appointments.clinicId, c.id), eq(daySessions.day, istNow().day)));
  const mean = (l: number[]) => l.length ? Math.round(l.reduce((a, b) => a + b, 0) / l.length) : null;
  const events = await db.select({ at: auditLog.at, actor: auditLog.actor, action: auditLog.action, target: auditLog.target }).from(auditLog).where(eq(auditLog.clinicId, c.id)).orderBy(desc(auditLog.at)).limit(60);
  return {
    me: staff.id, demo: c.isDemo, clinic: c, staff: people.map(({ email, ...s }) => ({ ...s, username: usernameOf(email) })), events,
    stats: {
      tokens: today.length, seen: today.filter(a => a.status === 'done').length, noShow: today.filter(a => a.status === 'no_show').length,
      patients: await db.$count(patients, and(eq(patients.clinicId, c.id), isNotNull(patients.userId))),
      waitInClinic: mean(today.filter(a => a.arrivedAt && a.startedAt).map(a => (a.startedAt!.getTime() - a.arrivedAt!.getTime()) / 60_000)),
      visit: mean(today.filter(a => a.status === 'done' && a.startedAt && a.endedAt).map(a => (a.endedAt!.getTime() - a.startedAt!.getTime()) / 60_000))
    }
  };
});
export const PUT = api({ who: ['doctor'], body: clinicForm }, async ({ staff, body }) => {
  const [old] = await db.select().from(clinics).where(eq(clinics.id, staff.clinicId));
  await db.update(clinics).set(body).where(eq(clinics.id, staff.clinicId));
  // if the clinic moved, every saved travel time must be worked out again
  if (old.lat !== body.lat || old.lng !== body.lng)
    for (const p of await db.select().from(profiles).where(eq(profiles.clinicId, staff.clinicId)))
      await db.update(profiles).set({ travelMinutes: travelMinutes(open<Point>(p.locationEnc, 'place:' + p.userId), body) }).where(eq(profiles.userId, p.userId));
  await log(staff.clinicId, staffName(staff), 'changed clinic settings');
});
