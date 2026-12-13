import { eq } from 'drizzle-orm';
import { appointments, clinics, daySessions, db, patients, prescriptions } from '@/db';
import { isUuid, log, staffName, type Me } from './api';
import { open } from './crypto';
import { notFound } from './errors';
import type { Rx } from './forms';
import { istNow } from './time';

/** Opens a prescription for its patient, or a doctor of the same clinic. Everyone else gets "not found". */
export async function readRx(me: Me, id: string) {
  if (!isUuid(id)) throw notFound();
  const [x] = await db.select({ rx: prescriptions, p: patients, c: clinics, day: daySessions.day, token: appointments.token }).from(prescriptions)
    .innerJoin(appointments, eq(appointments.id, prescriptions.appointmentId)).innerJoin(patients, eq(patients.id, appointments.patientId))
    .innerJoin(daySessions, eq(daySessions.id, appointments.sessionId)).innerJoin(clinics, eq(clinics.id, prescriptions.clinicId)).where(eq(prescriptions.id, id));
  const owner = x?.p.userId === me.id, doctor = me.staff?.role === 'doctor' && me.staff.clinicId === x?.rx.clinicId;
  if (!x || (!owner && !doctor)) throw notFound();
  await log(x.rx.clinicId, doctor && !owner ? staffName(me.staff!) : 'patient', 'opened a prescription', `token #${x.token}, ${x.day}`);
  return {
    raw: x.rx, view: {
      id, day: x.day, token: x.token, patient: x.p.name, age: istNow().year - x.p.birthYear, doctor: x.rx.doctorName, regNo: x.rx.doctorRegNo, fileType: x.rx.fileType,
      clinic: { name: x.c.name, address: x.c.address, phone: x.c.phone }, demo: x.c.isDemo, ...open<Rx>(x.rx.contentEnc, 'rx:' + x.rx.appointmentId)
    }
  };
}
