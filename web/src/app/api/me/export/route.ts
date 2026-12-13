import { eq } from 'drizzle-orm';
import { appointments, daySessions, db, patients, prescriptions } from '@/db';
import { api } from '@/lib/api';
import { open } from '@/lib/crypto';
import { readReason } from '@/lib/queue';

export const GET = api({ who: 'patient', limit: ['export', 5, 600] }, async ({ me, profile: p }) => {
  const people = await db.select().from(patients).where(eq(patients.userId, me.id));
  const visits = await db.select({ a: appointments, s: daySessions, rx: prescriptions }).from(appointments).innerJoin(patients, eq(patients.id, appointments.patientId))
    .innerJoin(daySessions, eq(daySessions.id, appointments.sessionId)).leftJoin(prescriptions, eq(prescriptions.appointmentId, appointments.id)).where(eq(patients.userId, me.id));
  const data = {
    account: { email: me.email, name: p.name, mobile: p.mobile, place: open(p.locationEnc, 'place:' + me.id), agreedToPrivacyNotice: p.consentAt },
    people: people.map(x => ({ name: x.name, birthYear: x.birthYear, relation: x.relation })),
    visits: visits.map(({ a, s, rx }) => ({
      person: people.find(x => x.id === a.patientId)?.name, day: s.day, token: a.token, status: a.status, reason: readReason(a),
      prescription: rx ? { doctor: rx.doctorName, ...open<object>(rx.contentEnc, 'rx:' + a.id) } : null
    }))
  };
  return new Response(JSON.stringify(data, null, 2), { headers: { 'Content-Type': 'application/json', 'Content-Disposition': 'attachment; filename="my-clinic-data.json"', 'Cache-Control': 'no-store' } });
});
