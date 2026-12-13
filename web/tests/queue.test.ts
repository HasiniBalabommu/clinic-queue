import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { eq, sql } from 'drizzle-orm';
import { appointments, clinics, closeDb, daySessions, db, notifications, patients, profiles, user } from '@/db';
import { seal } from '@/lib/crypto';
import { safeLog } from '@/lib/errors';
import { act, book, brokeRule, callNext, cancelOwn, dueAlerts, evaluate, load, nameKey, sayHere, setDelay, waitMinutes, walkIn } from '@/lib/queue';
import { myQueues } from '@/lib/patient';

// Monday 5 January 2026, 10:00 in India
const at = (hm: string) => new Date(`2026-01-05T${hm}:00+05:30`);
const DAY = '2026-01-05', TEN = 600;
let clinicId: string, n = 0;

async function family(size = 1, travel = 20, cid = clinicId) {
  const id = randomUUID(), k = ++n;
  await db.insert(user).values({ id, name: 'P' + k, email: `p${k}-${id}@test.dev` });
  await db.insert(profiles).values({ userId: id, clinicId: cid, name: 'P' + k, mobile: String(6000000000 + k), travelMinutes: travel, consentAt: new Date(), locationEnc: seal({}, 'place:' + id) });
  const rows = await db.insert(patients).values(Array.from({ length: size }, (_, i) => ({ clinicId: cid, userId: id, name: `P${k}-${i}`, nameKey: `p${k} ${i}`, birthYear: 2015 + i }))).returning();
  return { id, people: rows.map(r => r.id) };
}
type F = Awaited<ReturnType<typeof family>>;
const take = (f: F, now = at('10:00'), people = f.people) => book(f.id, { day: DAY, fromMin: TEN, people: people.map(patientId => ({ patientId, reason: 'Fever' })) }, now);
const status = async (id: string) => (await db.select().from(appointments).where(eq(appointments.id, id)))[0].status;

beforeEach(async () => {
  const [c] = await db.insert(clinics).values({ name: 'Test', lat: 12.97, lng: 77.6, avgMinutes: 10, alertAhead: 4, bufferMinutes: 15, maxTokens: 200, hours: [{ days: [1], from: '10:00', to: '14:00' }] }).returning();
  clinicId = c.id;
});
afterAll(closeDb);

describe('tokens', () => {
  it('gives 50 different tokens to 50 families booking at the same moment', async () => {
    const fams = await Promise.all(Array.from({ length: 50 }, () => family()));
    const got = (await Promise.all(fams.map(f => take(f)))).map(r => r.tokens[0].token).sort((a, b) => a - b);
    expect(got).toEqual(Array.from({ length: 50 }, (_, i) => i + 1));
  });
  it('gives two children on one account tokens back to back, even while others book', async () => {
    const pairs = await Promise.all(Array.from({ length: 15 }, () => family(2)));
    for (const r of await Promise.all(pairs.map(f => take(f)))) expect(r.tokens[1].token).toBe(r.tokens[0].token + 1);
  });
  it('lets separate accounts at one address both book', async () => {
    const a = await family(), b = await family();
    await take(a); await expect(take(b)).resolves.toBeTruthy();
  });
  it('never gives one person two open tokens in a session, even with 10 taps at once', async () => {
    const f = await family();
    const r = await Promise.allSettled(Array.from({ length: 10 }, () => take(f)));
    expect(r.filter(x => x.status === 'fulfilled')).toHaveLength(1);
    expect(r.filter(x => x.status === 'rejected').every(x => (x as any).reason.code === 'already_booked')).toBe(true);
    const [s] = await db.select().from(daySessions).where(eq(daySessions.clinicId, clinicId));
    expect(s.lastToken).toBe(1);
  });
  it('lets a person book again after cancelling', async () => {
    const f = await family(), r = await take(f);
    await cancelOwn(f.id, r.tokens[0].id);
    expect((await take(f)).tokens[0].token).toBe(2);
  });
  it("refuses another family's child, a closed time and a full session", async () => {
    const a = await family(), b = await family(2);
    await expect(book(a.id, { day: DAY, fromMin: TEN, people: [{ patientId: b.people[0], reason: 'x' }] }, at('10:00'))).rejects.toMatchObject({ code: 'forbidden' });
    await expect(take(a, at('14:00'))).rejects.toMatchObject({ code: 'slot_closed' });
    await db.update(clinics).set({ maxTokens: 1 }).where(eq(clinics.id, clinicId));
    await expect(take(b)).rejects.toMatchObject({ code: 'full' });
  });
});

describe('accounts', () => {
  it('allows one account per mobile number', async () => {
    const a = await family(), b = await family();
    const [p] = await db.select().from(profiles).where(eq(profiles.userId, a.id));
    const e = await db.update(profiles).set({ mobile: p.mobile }).where(eq(profiles.userId, b.id)).catch(x => x);
    expect(brokeRule(e, 'one_account_per_mobile')).toBe(true);
  });
  it('treats small spelling differences as the same person', () => expect(nameKey('  Asha   RAO.')).toBe(nameKey('asha rao')));
});

describe('calling patients', () => {
  it('skips people who have not arrived and keeps their token', async () => {
    const [a, b, c] = [await family(), await family(), await family()];
    const r1 = await take(a); await take(b); const r3 = await take(c);
    await act(clinicId, r3.tokens[0].id, 'arrive');
    expect((await callNext(clinicId, r1.sessionId)).called?.token).toBe(3);
    expect(await status(r1.tokens[0].id)).toBe('booked');
    await act(clinicId, r1.tokens[0].id, 'arrive');
    expect((await callNext(clinicId, r1.sessionId)).called?.token).toBe(1);
    expect(await status(r3.tokens[0].id)).toBe('done');
  });
  it('keeps one patient with the doctor when two staff press Call together', async () => {
    const ids: string[] = []; let sid = '';
    for (let i = 0; i < 4; i++) { const r = await take(await family()); sid = r.sessionId; ids.push(r.tokens[0].id); await act(clinicId, r.tokens[0].id, 'arrive'); }
    await Promise.allSettled([callNext(clinicId, sid), callNext(clinicId, sid)]);
    expect((await load(sid)).rows.filter(r => r.status === 'with_doctor')).toHaveLength(1);
  });
  it("cannot touch another clinic's queue", async () => {
    const r = await take(await family()); const [other] = await db.insert(clinics).values({ name: 'Other', lat: 0, lng: 0, hours: [] }).returning();
    await expect(act(other.id, r.tokens[0].id, 'arrive')).rejects.toMatchObject({ code: 'not_found' });
    await expect(callNext(other.id, r.sessionId)).rejects.toMatchObject({ code: 'not_found' });
  });
  it('only lets the clinic confirm that a patient is here', async () => {
    const a = await family(), b = await family(), r = await take(a), id = r.tokens[0].id;
    await expect(sayHere(b.id, id, at('10:05'))).rejects.toMatchObject({ code: 'changed' }); // not their token
    await expect(sayHere(a.id, id, new Date('2026-01-04T10:00:00+05:30'))).rejects.toMatchObject({ code: 'changed' }); // not today
    await sayHere(a.id, id, at('10:05')); expect(await status(id)).toBe('booked');
    await expect(callNext(clinicId, r.sessionId)).rejects.toMatchObject({ code: 'nobody_here' });
    expect(dueAlerts(await load(r.sessionId), at('10:06'))).toEqual([]); // no "leave now" for someone who says they are here
    await act(clinicId, id, 'not_here'); expect((await load(r.sessionId)).rows[0].hereAt).toBeNull();
    await act(clinicId, id, 'arrive'); await callNext(clinicId, r.sessionId); await act(clinicId, id, 'finish'); expect(await status(id)).toBe('done');
  });
  it('adds a walk-in who is already at the clinic', async () => {
    await take(await family());
    const w = await walkIn(clinicId, { name: 'Walk In', birthYear: 1990, reason: 'Cough' }, at('10:30'));
    expect(w.token).toBe(2); expect(await status(w.id)).toBe('arrived');
  });
});

describe('alerts', () => {
  it('tells a far patient to leave earlier than a near one', async () => {
    const near = await family(1, 10), far = await family(1, 90);
    const r = await take(near, at('08:00')); await take(far, at('08:00'));
    const q = await load(r.sessionId), who = (hm: string) => dueAlerts(q, at(hm)).map(a => a.userId);
    expect(who('08:15')).toEqual([]);
    expect(who('08:40')).toEqual([far.id]);
    expect(who('09:40')).toContain(near.id);
  });
  it('does not tell the first patients to leave the evening before', async () => {
    const r = await take(await family(1, 10), at('08:00'));
    expect(dueAlerts(await load(r.sessionId), new Date('2026-01-04T20:00:00+05:30'))).toEqual([]);
  });
  it('tells people when 4 are ahead once the session is running, however near they live', async () => {
    const fams: F[] = []; let sid = '';
    for (let i = 0; i < 7; i++) { const f = await family(1, 5); fams.push(f); sid = (await take(f, at('09:00'))).sessionId; }
    const told = dueAlerts(await load(sid), at('10:00')).map(a => a.userId);
    expect(told).toContain(fams[4].id); expect(told).not.toContain(fams[5].id);
  });
  it('sends each alert once, even when checked 10 times at once', async () => {
    const r = await take(await family(1, 60));
    const sent = (await Promise.all(Array.from({ length: 10 }, () => evaluate(r.sessionId, at('10:00'))))).flat();
    expect(sent).toHaveLength(1);
    expect(await db.$count(notifications, eq(notifications.appointmentId, r.tokens[0].id))).toBe(2); // booked + leave now
  });
  it('tells everyone waiting when the doctor is late, and moves the estimate', async () => {
    const f = await family(), r = await take(f, at('09:00'));
    const wait = async () => { const q = await load(r.sessionId); return waitMinutes(q.rows, 0, q.session, 10, at('09:00')); };
    expect(await wait()).toBe(60);
    expect(await setDelay(clinicId, r.sessionId, 30)).toHaveLength(1);
    expect(await setDelay(clinicId, r.sessionId, 45)).toHaveLength(1);
    expect(await wait()).toBe(105);
  });
});

describe('privacy', () => {
  it('shows other patients as token numbers only', async () => {
    const real = new Date(), day = new Date(real.getTime() + 330 * 60_000).toISOString().slice(0, 10);
    await db.update(clinics).set({ hours: [{ days: [0, 1, 2, 3, 4, 5, 6], from: '00:00', to: '23:59' }] }).where(eq(clinics.id, clinicId));
    const a = await family(), b = await family();
    for (const f of [a, b]) await book(f.id, { day, fromMin: 0, people: [{ patientId: f.people[0], reason: 'Secret reason' + f.id }] }, real);
    const [q] = await myQueues(a.id), text = JSON.stringify(q);
    const [pb] = await db.select().from(patients).where(eq(patients.id, b.people[0]));
    expect(q.board).toHaveLength(2); expect(text).not.toContain(pb.name); expect(text).not.toContain(b.id); expect(text).not.toContain(b.people[0]);
  });
  it('keeps names and numbers out of error logs', async () => {
    const a = await family(), [p] = await db.select().from(profiles).where(eq(profiles.userId, a.id));
    const e = await db.insert(profiles).values({ ...p, userId: (await family()).id }).catch(x => x);
    expect(String(e)).toContain(p.mobile); expect(safeLog(e)).toBe('database error 23505 profiles_pkey');
    expect(safeLog(new Error('cannot reach asha@x.com'))).not.toContain('asha');
  });
  it('stores reasons encrypted', async () => {
    const r = await take(await family());
    const raw = await db.execute<{ t: string }>(sql`select encode(reason_enc, 'escape') as t from appointments where id = ${r.tokens[0].id}`);
    expect(raw.rows[0].t).not.toContain('Fever');
  });
});
