import { and, eq, inArray, like, lt } from 'drizzle-orm';
import { hashPassword } from 'better-auth/crypto';
import { createHmac, randomUUID } from 'node:crypto';
import { account, appointments, clinics, daySessions, db, patients, prescriptions, profiles, staff, user, type Status } from '@/db';
import { auth } from './auth';
import { seal } from './crypto';
import type { Rx } from './forms';
import { evaluate, nameKey, reasonKey } from './queue';
import { addDays, istNow } from './time';
import { travelMinutes } from './travel';

export const DEMO_ROLES = ['patient', 'reception', 'doctor', 'admin'] as const;
export type DemoRole = typeof DEMO_ROLES[number];
const mail = (role: DemoRole, clinicId: string) => `${role}.${clinicId}@demo.invalid`;
/** Demo logins are made and used only by this server. Their password is worked out from its secret, never shown or stored. */
const secret = (clinicId: string) => createHmac('sha256', process.env.BETTER_AUTH_SECRET!).update('demo:' + clinicId).digest('base64url');
const hm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

/** Each visitor gets a private clinic of made-up people, so visitors never see each other and no real data is involved. */
export async function createDemo(now = new Date()) {
  const old = await db.select({ id: clinics.id }).from(clinics).where(and(eq(clinics.isDemo, true), lt(clinics.createdAt, new Date(now.getTime() - 86_400_000)))).limit(50);
  for (const o of old) await db.delete(user).where(like(user.email, `%.${o.id}@demo.invalid`));
  if (old.length) await db.delete(clinics).where(inArray(clinics.id, old.map(o => o.id)));

  const t = istNow(now), from = Math.max(0, Math.floor((t.min - 60) / 30) * 30), to = Math.min(1439, from + 420), day = t.day;
  const ago = (m: number) => new Date(now.getTime() - m * 60_000);
  return db.transaction(async tx => {
    const [c] = await tx.insert(clinics).values({
      name: 'Sunrise Family Clinic', address: 'Pondy Bazaar, T. Nagar, Chennai 600017', phone: '044 0000 0000', email: 'hello@sunrise.example', lat: 13.0405, lng: 80.2337, isDemo: true, avgMinutes: 8,
      hours: [{ days: [0, 1, 2, 3, 4, 5, 6], from: hm(from), to: hm(to) }]
    }).returning();
    const names = { patient: 'Asha Rao', reception: 'Meena', doctor: 'Dr. Arjun Nair', admin: 'Clinic owner' };
    const ids = Object.fromEntries(DEMO_ROLES.map(r => [r, randomUUID()])) as Record<DemoRole, string>;
    await tx.insert(user).values(DEMO_ROLES.map(r => ({ id: ids[r], name: names[r], email: mail(r, c.id) })));
    const password = await hashPassword(secret(c.id));
    await tx.insert(account).values(DEMO_ROLES.map(r => ({ id: randomUUID(), accountId: ids[r], providerId: 'credential', userId: ids[r], password })));
    await tx.insert(staff).values((['reception', 'doctor', 'admin'] as const).map(r => ({ clinicId: c.id, userId: ids[r], name: names[r], role: r, regNo: r === 'doctor' ? 'DEMO-0000' : '' })));
    const place = { address: '12, Luz Church Road, Mylapore, Chennai', lat: 13.0339, lng: 80.2676 };
    await tx.insert(profiles).values({ userId: ids.patient, clinicId: c.id, name: names.patient, mobile: '9000000001', consentAt: now, travelMinutes: travelMinutes(place, c), locationEnc: seal(place, 'place:' + ids.patient) });

    const person = async (name: string, age: number, relation: string, userId: string | null = null) =>
      (await tx.insert(patients).values({ clinicId: c.id, userId, name, nameKey: nameKey(name), birthYear: t.year - age, relation }).returning())[0].id;
    await person('Asha Rao', 34, 'self', ids.patient);
    const kid1 = await person('Kabir Rao', 7, 'child', ids.patient), kid2 = await person('Tara Rao', 4, 'child', ids.patient);

    const [s] = await tx.insert(daySessions).values({ clinicId: c.id, day, fromMin: from, toMin: to, lastToken: 11 }).returning();
    const visit = async (token: number, patientId: string, reason: string, status: Status, times: { hereAt?: Date; arrivedAt?: Date; startedAt?: Date; endedAt?: Date } = {}, sessionId = s.id) =>
      (await tx.insert(appointments).values({ clinicId: c.id, sessionId, patientId, token, reasonEnc: seal(reason, reasonKey(patientId)), status, createdAt: ago(90), ...times }).returning())[0].id;
    const others: [string, number, string, Status, [number?, number?, number?]][] = [
      ['Ramesh Kumar', 52, 'Blood pressure check', 'done', [58, 45, 36]], ['Sunita Devi', 41, 'Back pain', 'done', [50, 36, 29]], ['Imran Sheikh', 29, 'Sore throat', 'done', [44, 29, 20]],
      ['Lakshmi Iyer', 63, 'Diabetes review', 'no_show', []], ['John Mathew', 37, 'Skin rash', 'with_doctor', [30, 3]], ['Pooja Shetty', 26, 'Headache for two days', 'arrived', [18]],
      ['Vikram Gowda', 45, 'Knee pain', 'booked', []], ['Fatima Begum', 58, 'Follow-up visit', 'arrived', [9]], ['Deepak Jain', 33, 'Cough', 'booked', []]
    ];
    let n = 0;
    for (const [name, a, why, st, [arr, start, end]] of others) {
      const opt = (m?: number) => m === undefined ? undefined : ago(m);
      await visit(++n, await person(name, a, 'other'), why, st, { hereAt: name === 'Vikram Gowda' ? ago(1) : undefined, arrivedAt: opt(arr), startedAt: opt(start), endedAt: st === 'no_show' ? ago(20) : opt(end) });
    }
    await visit(10, kid1, 'Fever since last night', 'booked');
    await visit(11, kid2, 'Cold and cough', 'booked');

    // one earlier visit, so history and a prescription can be seen
    const [was] = await tx.insert(daySessions).values({ clinicId: c.id, day: addDays(day, -21), fromMin: from, toMin: to, lastToken: 4 }).returning();
    const before = await visit(4, kid1, 'Ear pain', 'done', { startedAt: ago(21 * 1440), endedAt: ago(21 * 1440 - 9) }, was.id);
    const rx: Rx = { diagnosis: 'Mild ear infection (sample)', advice: 'Keep the ear dry. Plenty of rest and fluids.', followUp: 'After 5 days if pain continues', medicines: [{ name: 'Sample syrup A', dose: '5 ml', when: 'Morning and night, after food', days: '5 days' }, { name: 'Sample ear drops B', dose: '2 drops', when: 'Three times a day', days: '5 days' }] };
    await tx.insert(prescriptions).values({ clinicId: c.id, appointmentId: before, doctorName: names.doctor, doctorRegNo: 'DEMO-0000', contentEnc: seal(rx, 'rx:' + before) });
    return { clinicId: c.id, sessionId: s.id };
  }).then(async r => { await evaluate(r.sessionId, now); return r.clinicId; });
}

/** Logs the visitor in as one of their own demo clinic's made-up people. */
export async function demoLogin(clinicId: string, role: DemoRole, headers: Headers) {
  const [c] = await db.select().from(clinics).where(and(eq(clinics.id, clinicId), eq(clinics.isDemo, true)));
  if (!c) throw new Error('Not a demo clinic');
  return auth.api.signInEmail({ body: { email: mail(role, clinicId), password: secret(clinicId) }, headers, asResponse: true });
}
