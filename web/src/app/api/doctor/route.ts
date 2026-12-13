import { and, desc, eq, ne } from 'drizzle-orm';
import { appointments, clinics, daySessions, db, notifications, patients, prescriptions } from '@/db';
import { api, later, log, staffName } from '@/lib/api';
import { open, seal, sealBytes } from '@/lib/crypto';
import { AppError, notFound } from '@/lib/errors';
import { fileType, rxForm, type Rx } from '@/lib/forms';
import { act, evaluate, readReason, type Alert } from '@/lib/queue';
import { istNow } from '@/lib/time';
import { isUuid } from '@/lib/api';

/** One patient's visit with the reason and earlier prescriptions. Doctors only. */
export const GET = api({ who: ['doctor'] }, async ({ staff, url }) => {
  const id = url.searchParams.get('id') || '';
  if (!isUuid(id)) throw notFound();
  const [x] = await db.select({ a: appointments, p: patients, s: daySessions, rx: prescriptions }).from(appointments).innerJoin(patients, eq(patients.id, appointments.patientId))
    .innerJoin(daySessions, eq(daySessions.id, appointments.sessionId)).leftJoin(prescriptions, eq(prescriptions.appointmentId, appointments.id))
    .where(and(eq(appointments.id, id), eq(appointments.clinicId, staff.clinicId)));
  if (!x) throw notFound();
  const past = await db.select({ a: appointments, day: daySessions.day, rx: prescriptions }).from(appointments).innerJoin(daySessions, eq(daySessions.id, appointments.sessionId))
    .leftJoin(prescriptions, eq(prescriptions.appointmentId, appointments.id))
    .where(and(eq(appointments.patientId, x.p.id), eq(appointments.status, 'done'), ne(appointments.id, id))).orderBy(desc(daySessions.day)).limit(20);
  await log(staff.clinicId, staffName(staff), 'opened a patient', `token #${x.a.token}, ${x.s.day}`);
  return {
    id, token: x.a.token, status: x.a.status, name: x.p.name, age: istNow().year - x.p.birthYear, reason: readReason(x.a),
    rx: x.rx ? { id: x.rx.id, hasFile: Boolean(x.rx.fileType), ...open<Rx>(x.rx.contentEnc, 'rx:' + id) } : null,
    past: past.map(h => ({ day: h.day, reason: readReason(h.a), rxId: h.rx?.id ?? null, diagnosis: h.rx ? open<Rx>(h.rx.contentEnc, 'rx:' + h.a.id).diagnosis : '' }))
  };
});

export const POST = api({ who: ['doctor'], body: rxForm, limit: ['rx', 60, 600] }, async ({ staff, body: b }) => {
  const [x] = await db.select({ a: appointments, p: patients, c: clinics }).from(appointments).innerJoin(patients, eq(patients.id, appointments.patientId)).innerJoin(clinics, eq(clinics.id, appointments.clinicId))
    .where(and(eq(appointments.id, b.appointmentId), eq(appointments.clinicId, staff.clinicId)));
  if (!x) throw notFound();
  if (!['with_doctor', 'done'].includes(x.a.status)) throw new AppError(409, 'not_seen', 'Call this patient in before writing a prescription.');
  if (!b.diagnosis && !b.advice && !b.medicines.length && !b.file) throw new AppError(400, 'empty', 'Write a medicine, advice or diagnosis first.');
  let file: { fileEnc: Buffer; fileType: string } | undefined;
  if (b.file) {
    if (x.c.isDemo) throw new AppError(403, 'demo', 'Files are switched off in the demo.');
    const raw = Buffer.from(b.file, 'base64'), type = fileType(raw);
    if (!type) throw new AppError(400, 'bad_file', 'Please choose a JPG, PNG or PDF file.');
    if (raw.length > 3_000_000) throw new AppError(413, 'too_big', 'That file is too big. The limit is 3 MB.');
    file = { fileEnc: sealBytes(raw, 'file:' + x.a.id), fileType: type };
  }
  const rx: Rx = { diagnosis: b.diagnosis, advice: b.advice, followUp: b.followUp, medicines: b.medicines };
  const values = { contentEnc: seal(rx, 'rx:' + x.a.id), doctorName: staff.name, doctorRegNo: staff.regNo, updatedAt: new Date(), ...file };
  const [saved] = await db.insert(prescriptions).values({ clinicId: staff.clinicId, appointmentId: x.a.id, ...values }).onConflictDoUpdate({ target: prescriptions.appointmentId, set: values }).returning({ id: prescriptions.id });
  await log(staff.clinicId, staffName(staff), 'saved a prescription', `token #${x.a.token}`);
  if (x.p.userId) {
    const a: Alert = { userId: x.p.userId, appointmentId: x.a.id, kind: 'prescription', data: { token: x.a.token, name: x.p.name } };
    const isNew = await db.insert(notifications).values(a).onConflictDoNothing().returning({ id: notifications.id });
    if (isNew.length) later([a]);
  }
  if (b.finish && x.a.status === 'with_doctor') later(await evaluate(await act(staff.clinicId, x.a.id, 'finish')));
  return saved;
});
