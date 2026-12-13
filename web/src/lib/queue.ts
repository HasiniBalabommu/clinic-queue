import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import {
  appointments, clinics, daySessions, db, notifications, patients, profiles,
  type AlertKind, type Status, type Tx
} from '@/db';
import { open, seal } from './crypto';
import { AppError, forbidden, notFound } from './errors';
import { istMoment, istNow, openSlots } from './time';

type Session = typeof daySessions.$inferSelect;
type Clinic = typeof clinics.$inferSelect;
type Appt = typeof appointments.$inferSelect;
export type Alert = { userId: string; appointmentId: string; kind: AlertKind; data: { token: number; name: string; minutes?: number; ahead?: number } };

export const ACTIVE: Status[] = ['booked', 'arrived', 'with_doctor'];
export const reasonKey = (patientId: string) => 'reason:' + patientId;
export const readReason = (a: { reasonEnc: Buffer; patientId: string }) => open<string>(a.reasonEnc, reasonKey(a.patientId));

/* ---------- waiting time ---------- */
export type Row = Pick<Appt, 'id' | 'token' | 'status' | 'startedAt' | 'endedAt'>;

/** Average visit length: the clinic's setting, corrected by today's real visits once 3 are finished. */
export function averageVisit(rows: Row[], setting: number) {
  const real = rows.filter(r => r.status === 'done' && r.startedAt && r.endedAt)
    .map(r => (r.endedAt!.getTime() - r.startedAt!.getTime()) / 60_000).filter(m => m >= 1 && m <= 90);
  if (real.length < 3) return setting;
  const last = real.slice(-8);
  return Math.max(2, (last.reduce((a, b) => a + b, 0) / last.length + setting) / 2);
}
export function position(rows: Row[], me: { token: number; status: Status }) {
  const current = rows.find(r => r.status === 'with_doctor');
  const before = rows.filter(r => (r.status === 'booked' || r.status === 'arrived') && r.token < me.token).length;
  return { ahead: me.status === 'with_doctor' ? 0 : before + (current ? 1 : 0), passed: me.status === 'booked' && Boolean(current && current.token > me.token) };
}
export function waitMinutes(rows: Row[], ahead: number, s: Pick<Session, 'day' | 'fromMin' | 'delayMinutes'>, avgSetting: number, now = new Date()) {
  const avg = averageVisit(rows, avgSetting);
  const current = rows.find(r => r.status === 'with_doctor');
  if (current) {
    const left = Math.max(1, avg - (now.getTime() - current.startedAt!.getTime()) / 60_000);
    return Math.round(left + Math.max(0, ahead - 1) * avg);
  }
  const untilStart = Math.max(0, (istMoment(s.day, s.fromMin).getTime() - now.getTime()) / 60_000);
  return Math.round(untilStart + s.delayMinutes + ahead * avg);
}
export const hasStarted = (rows: Row[], s: Pick<Session, 'day' | 'fromMin'>, now = new Date()) =>
  rows.some(r => r.startedAt) || now >= istMoment(s.day, s.fromMin);

/* ---------- booking ---------- */
async function lockSession(tx: Tx, clinicId: string, slot: { day: string; fromMin: number; toMin: number }): Promise<Session> {
  await tx.insert(daySessions).values({ clinicId, ...slot }).onConflictDoNothing();
  const [s] = await tx.select().from(daySessions)
    .where(and(eq(daySessions.clinicId, clinicId), eq(daySessions.day, slot.day), eq(daySessions.fromMin, slot.fromMin))).for('update');
  return s;
}
/** True if `name` is the database rule that stopped the write. */
export function brokeRule(e: unknown, name: string): boolean {
  for (let x = e as any; x; x = x.cause) if (x.constraint === name) return true;
  return false;
}
const alreadyBooked = () => new AppError(409, 'already_booked', 'This person already has a token for this session.', 'इनका इस सेशन का टोकन पहले से है।');

/** Gives tokens back to back. Locking the session row makes two people booking together wait for each other. */
export async function book(userId: string, input: { day: string; fromMin: number; people: { patientId: string; reason: string }[] }, now = new Date()) {
  const ids = input.people.map(p => p.patientId);
  if (!ids.length || new Set(ids).size !== ids.length) throw new AppError(400, 'bad_people', 'Choose each person once.', 'हर व्यक्ति को एक बार चुनें।');
  try {
    return await db.transaction(async tx => {
      const [profile] = await tx.select().from(profiles).where(eq(profiles.userId, userId));
      if (!profile) throw forbidden();
      const [clinic] = await tx.select().from(clinics).where(eq(clinics.id, profile.clinicId));
      const slot = openSlots(clinic.hours, now).find(s => s.day === input.day && s.fromMin === input.fromMin);
      if (!slot) throw new AppError(409, 'slot_closed', 'This session is closed. Please choose another.', 'यह सेशन बंद है। दूसरा चुनें।');
      const mine = await tx.select().from(patients).where(and(inArray(patients.id, ids), eq(patients.userId, userId), eq(patients.archived, false)));
      if (mine.length !== ids.length) throw forbidden();

      const s = await lockSession(tx, clinic.id, slot);
      if (s.lastToken + ids.length > clinic.maxTokens) throw new AppError(409, 'full', 'This session is full. Please choose another.', 'यह सेशन भर गया है। दूसरा चुनें।');
      const rows = await tx.insert(appointments).values(input.people.map((p, i) => ({
        clinicId: clinic.id, sessionId: s.id, patientId: p.patientId, token: s.lastToken + i + 1, reasonEnc: seal(p.reason, reasonKey(p.patientId)), createdAt: now
      }))).returning({ id: appointments.id, token: appointments.token, patientId: appointments.patientId });
      await tx.update(daySessions).set({ lastToken: s.lastToken + ids.length }).where(eq(daySessions.id, s.id));
      await tx.insert(notifications).values(rows.map(r => ({
        userId, appointmentId: r.id, kind: 'booked' as const, data: { token: r.token, name: mine.find(m => m.id === r.patientId)!.name }
      })));
      return { sessionId: s.id, tokens: rows.map(r => ({ id: r.id, token: r.token, patientId: r.patientId })) };
    });
  } catch (e) {
    if (brokeRule(e, 'one_active_booking')) throw alreadyBooked();
    throw e;
  }
}

export async function walkIn(clinicId: string, input: { name: string; birthYear: number; reason: string }, now = new Date()) {
  return db.transaction(async tx => {
    const [clinic] = await tx.select().from(clinics).where(eq(clinics.id, clinicId));
    const today = openSlots(clinic.hours, now, 0)[0];
    if (!today) throw new AppError(409, 'slot_closed', 'There is no open session right now.', 'अभी कोई सेशन खुला नहीं है।');
    const s = await lockSession(tx, clinicId, today);
    const [p] = await tx.insert(patients).values({ clinicId, name: input.name, nameKey: nameKey(input.name), birthYear: input.birthYear, relation: 'walk_in' }).returning();
    const token = s.lastToken + 1;
    const [a] = await tx.insert(appointments).values({
      clinicId, sessionId: s.id, patientId: p.id, token, reasonEnc: seal(input.reason, reasonKey(p.id)), status: 'arrived', createdAt: now, arrivedAt: now
    }).returning({ id: appointments.id });
    await tx.update(daySessions).set({ lastToken: token }).where(eq(daySessions.id, s.id));
    return { sessionId: s.id, id: a.id, token };
  });
}
export const nameKey = (name: string) => name.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();

/* ---------- reception and doctor actions ---------- */
export type Action = 'arrive' | 'not_here' | 'no_show' | 'restore' | 'send_back' | 'finish';
const MOVES: Record<Action, { from: Status[]; to: Status }> = {
  arrive: { from: ['booked'], to: 'arrived' },
  not_here: { from: ['booked', 'arrived'], to: 'booked' },
  no_show: { from: ['booked', 'arrived'], to: 'no_show' },
  restore: { from: ['no_show'], to: 'booked' },
  send_back: { from: ['with_doctor'], to: 'arrived' },
  finish: { from: ['with_doctor'], to: 'done' }
};
const changed = () => new AppError(409, 'changed', 'The queue has just changed. Please check and try again.', 'कतार अभी बदली है। देखकर फिर कोशिश करें।');

async function lockFor(tx: Tx, clinicId: string, sessionId: string) {
  const [s] = await tx.select().from(daySessions).where(and(eq(daySessions.id, sessionId), eq(daySessions.clinicId, clinicId))).for('update');
  if (!s) throw notFound();
  return s;
}
export async function act(clinicId: string, id: string, action: Action, now = new Date()) {
  const [a] = await db.select().from(appointments).where(and(eq(appointments.id, id), eq(appointments.clinicId, clinicId)));
  if (!a) throw notFound();
  const move = MOVES[action];
  try {
    await db.transaction(async tx => {
      await lockFor(tx, clinicId, a.sessionId);
      const times = { arrive: { arrivedAt: now }, not_here: { arrivedAt: null, hereAt: null }, no_show: { endedAt: now }, restore: { endedAt: null, arrivedAt: null, hereAt: null }, send_back: { startedAt: null }, finish: { endedAt: now } }[action];
      const done = await tx.update(appointments).set({ status: move.to, ...times })
        .where(and(eq(appointments.id, id), inArray(appointments.status, move.from))).returning({ id: appointments.id });
      if (!done.length) throw changed();
    });
  } catch (e) { if (brokeRule(e, 'one_active_booking')) throw alreadyBooked(); throw e; }
  return a.sessionId;
}
/** Ends the current visit and calls the lowest token that has arrived (or one chosen by staff). Absent patients never block it. */
export async function callNext(clinicId: string, sessionId: string, chosen?: string, now = new Date()) {
  return db.transaction(async tx => {
    await lockFor(tx, clinicId, sessionId);
    const here = await tx.select().from(appointments)
      .where(and(eq(appointments.sessionId, sessionId), eq(appointments.status, 'arrived'))).orderBy(asc(appointments.token));
    const next = chosen ? here.find(a => a.id === chosen) : here[0];
    if (chosen && !next) throw changed();
    const ended = await tx.update(appointments).set({ status: 'done', endedAt: now })
      .where(and(eq(appointments.sessionId, sessionId), eq(appointments.status, 'with_doctor'))).returning({ id: appointments.id });
    if (!next && !ended.length) throw new AppError(409, 'nobody_here', 'Nobody has arrived yet. Mark a patient as arrived first.', 'अभी कोई नहीं आया है। पहले मरीज़ को "आ गए" करें।');
    if (next) {
      await tx.update(appointments).set({ status: 'with_doctor', startedAt: now }).where(eq(appointments.id, next.id));
      await tx.update(daySessions).set({ delayMinutes: 0 }).where(eq(daySessions.id, sessionId));
    }
    return { called: next ? { id: next.id, token: next.token } : null };
  });
}
export async function cancelOwn(userId: string, id: string, now = new Date()) {
  const r = await db.update(appointments).set({ status: 'cancelled', endedAt: now }).where(and(
    eq(appointments.id, id), inArray(appointments.status, ['booked', 'arrived']),
    inArray(appointments.patientId, db.select({ id: patients.id }).from(patients).where(eq(patients.userId, userId)))
  )).returning({ sessionId: appointments.sessionId });
  if (!r.length) throw notFound();
  return r[0].sessionId;
}

/** "I'm at the clinic", from the patient's phone. It only tells reception: the patient joins the line once the clinic confirms. */
export async function sayHere(userId: string, id: string, now = new Date()) {
  const r = await db.update(appointments).set({ hereAt: now }).where(and(
    eq(appointments.id, id), eq(appointments.status, 'booked'),
    inArray(appointments.patientId, db.select({ id: patients.id }).from(patients).where(eq(patients.userId, userId))),
    inArray(appointments.sessionId, db.select({ id: daySessions.id }).from(daySessions).where(eq(daySessions.day, istNow(now).day)))
  )).returning({ id: appointments.id });
  if (!r.length) throw changed();
}

/* ---------- alerts ---------- */
export async function load(sessionId: string) {
  const [x] = await db.select({ s: daySessions, c: clinics }).from(daySessions).innerJoin(clinics, eq(clinics.id, daySessions.clinicId)).where(eq(daySessions.id, sessionId));
  if (!x) throw notFound();
  const rows = await db.select({
    id: appointments.id, token: appointments.token, status: appointments.status, startedAt: appointments.startedAt, endedAt: appointments.endedAt, hereAt: appointments.hereAt,
    patientId: appointments.patientId, name: patients.name, userId: patients.userId, travel: profiles.travelMinutes
  }).from(appointments).innerJoin(patients, eq(patients.id, appointments.patientId)).leftJoin(profiles, eq(profiles.userId, patients.userId))
    .where(eq(appointments.sessionId, sessionId)).orderBy(asc(appointments.token));
  return { session: x.s as Session, clinic: x.c as Clinic, rows };
}
export type Loaded = Awaited<ReturnType<typeof load>>;

/** Works out who should be told something now. Pure, so every rule can be tested. */
export function dueAlerts({ session: s, clinic: c, rows }: Loaded, now = new Date()): Alert[] {
  const t = istNow(now);
  if (s.day !== t.day || t.min > s.toMin + 180) return [];
  const started = hasStarted(rows, s, now);
  const out: Alert[] = [];
  for (const r of rows) {
    if (!r.userId || !ACTIVE.includes(r.status)) continue;
    const { ahead } = position(rows, r);
    const wait = waitMinutes(rows, ahead, s, c.avgMinutes, now);
    const add = (kind: AlertKind) => out.push({ userId: r.userId!, appointmentId: r.id, kind, data: { token: r.token, name: r.name, minutes: wait, ahead } });
    if (r.status === 'with_doctor') add('your_turn');
    else if (r.status === 'arrived') { if (started && ahead <= 1) add('next'); }
    else if (r.hereAt) continue; // already at the clinic, waiting to be confirmed
    else if (wait <= (r.travel ?? 0) + c.bufferMinutes || (started && ahead <= c.alertAhead)) add('leave_now');
  }
  return out;
}
/** Saves due alerts. The database allows one of each kind per token, so nobody is told twice. Returns only the new ones. */
export async function evaluate(sessionId: string, now = new Date()): Promise<Alert[]> {
  const due = dueAlerts(await load(sessionId), now);
  if (!due.length) return [];
  const saved = await db.insert(notifications).values(due).onConflictDoNothing().returning({ a: notifications.appointmentId, k: notifications.kind });
  return due.filter(d => saved.some(s => s.a === d.appointmentId && s.k === d.kind));
}
/** Runs the alert check at most once every 20 seconds per session, whoever is looking. Needs no always-on server. */
export async function tick(sessionId: string, now = new Date()): Promise<Alert[]> {
  const r = await db.update(daySessions).set({ lastTick: sql`now()` })
    .where(and(eq(daySessions.id, sessionId), sql`${daySessions.lastTick} < now() - interval '20 seconds'`)).returning({ id: daySessions.id });
  return r.length ? evaluate(sessionId, now) : [];
}
export async function setDelay(clinicId: string, sessionId: string, minutes: number): Promise<Alert[]> {
  await db.transaction(async tx => { await lockFor(tx, clinicId, sessionId); await tx.update(daySessions).set({ delayMinutes: minutes }).where(eq(daySessions.id, sessionId)); });
  if (!minutes) return [];
  const { rows } = await load(sessionId);
  const list: Alert[] = rows.filter(r => r.userId && (r.status === 'booked' || r.status === 'arrived'))
    .map(r => ({ userId: r.userId!, appointmentId: r.id, kind: 'delay', data: { token: r.token, name: r.name, minutes } }));
  if (list.length) await db.insert(notifications).values(list).onConflictDoUpdate({
    target: [notifications.appointmentId, notifications.kind], set: { data: sql`excluded.data`, createdAt: sql`now()`, readAt: null }
  });
  return list;
}
