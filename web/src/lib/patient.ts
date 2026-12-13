import { and, asc, desc, eq, gte, inArray } from 'drizzle-orm';
import { appointments, daySessions, db, patients, prescriptions } from '@/db';
import { ACTIVE, hasStarted, load, position, readReason, waitMinutes } from './queue';
import { istNow } from './time';

export async function myPeople(userId: string) {
  const year = istNow().year;
  const rows = await db.select().from(patients).where(and(eq(patients.userId, userId), eq(patients.archived, false))).orderBy(asc(patients.createdAt));
  return rows.map(p => ({ id: p.id, name: p.name, age: year - p.birthYear, relation: p.relation }));
}
export async function activeSessions(userId: string) {
  const rows = await db.select({ sessionId: appointments.sessionId })
    .from(appointments).innerJoin(patients, eq(patients.id, appointments.patientId)).innerJoin(daySessions, eq(daySessions.id, appointments.sessionId))
    .where(and(eq(patients.userId, userId), inArray(appointments.status, ACTIVE), gte(daySessions.day, istNow().day)))
    .orderBy(asc(daySessions.day), asc(daySessions.fromMin));
  return [...new Set(rows.map(a => a.sessionId))];
}

/** What a patient sees. Other people appear only as token numbers: no names, no reasons. */
export async function myQueues(userId: string, now = new Date()) {
  return Promise.all((await activeSessions(userId)).map(async sid => {
    const { session: s, clinic: c, rows } = await load(sid);
    const own = rows.filter(r => r.userId === userId && ACTIVE.includes(r.status));
    const reasons = own.length ? await db.select({ id: appointments.id, patientId: appointments.patientId, reasonEnc: appointments.reasonEnc }).from(appointments).where(inArray(appointments.id, own.map(r => r.id))) : [];
    return {
      sessionId: sid, day: s.day, fromMin: s.fromMin, toMin: s.toMin, delay: s.delayMinutes, started: hasStarted(rows, s, now), isToday: s.day === istNow(now).day,
      current: rows.find(r => r.status === 'with_doctor')?.token ?? null,
      board: rows.filter(r => ACTIVE.includes(r.status)).map(r => ({ token: r.token, status: r.status, mine: r.userId === userId })),
      mine: own.map(r => {
        const { ahead, passed } = position(rows, r);
        const wait = waitMinutes(rows, ahead, s, c.avgMinutes, now);
        const turnAt = now.getTime() + wait * 60_000;
        return {
          id: r.id, token: r.token, name: r.name, status: r.status, here: Boolean(r.hereAt), ahead, passed, wait, turnAt, travel: r.travel ?? 0,
          leaveAt: Math.max(now.getTime(), turnAt - ((r.travel ?? 0) + c.bufferMinutes) * 60_000), reason: readReason(reasons.find(x => x.id === r.id)!)
        };
      })
    };
  }));
}
export async function myVisits(userId: string) {
  const today = istNow().day;
  const rows = await db.select({
    id: appointments.id, token: appointments.token, status: appointments.status, name: patients.name, day: daySessions.day, fromMin: daySessions.fromMin,
    rx: prescriptions.id, doctor: prescriptions.doctorName, patientId: appointments.patientId, reasonEnc: appointments.reasonEnc
  }).from(appointments).innerJoin(patients, eq(patients.id, appointments.patientId)).innerJoin(daySessions, eq(daySessions.id, appointments.sessionId))
    .leftJoin(prescriptions, eq(prescriptions.appointmentId, appointments.id))
    .where(eq(patients.userId, userId)).orderBy(desc(daySessions.day), desc(appointments.token)).limit(100);
  return rows.filter(r => !(ACTIVE.includes(r.status) && r.day >= today && !r.rx)).map(({ reasonEnc, patientId, ...r }) => ({
    ...r, status: ACTIVE.includes(r.status) ? (r.rx ? 'done' : 'missed') : r.status, reason: readReason({ reasonEnc, patientId })
  }));
}
