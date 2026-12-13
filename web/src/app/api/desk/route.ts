import { and, asc, eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import { clinics, daySessions, db, patients, profiles } from '@/db';
import { api, later, log, staffName } from '@/lib/api';
import { age, birthYear, personName, reason, uuid } from '@/lib/forms';
import { act, callNext, evaluate, hasStarted, load, position, setDelay, tick, waitMinutes, walkIn } from '@/lib/queue';
import { notFound } from '@/lib/errors';
import { istNow, slotsOn } from '@/lib/time';

const STAFF = ['reception', 'doctor', 'admin'] as const;

export const GET = api({ who: [...STAFF] }, async ({ staff, url }) => {
  const now = new Date(), t = istNow(now);
  const [c] = await db.select().from(clinics).where(eq(clinics.id, staff.clinicId));
  const slots = slotsOn(c.hours, t.day);
  const made = await db.select().from(daySessions).where(and(eq(daySessions.clinicId, c.id), eq(daySessions.day, t.day))).orderBy(asc(daySessions.fromMin));
  const all = [...slots.filter(s => !made.some(m => m.fromMin === s.fromMin)).map(s => ({ id: null, ...s })), ...made.map(m => ({ id: m.id, day: m.day, fromMin: m.fromMin, toMin: m.toMin }))].sort((a, b) => a.fromMin - b.fromMin);
  const want = Number(url.searchParams.get('from') ?? NaN);
  const pick = all.find(s => s.fromMin === want) ?? all.find(s => t.min <= s.toMin) ?? all.at(-1) ?? null;
  const base = { clinic: { name: c.name, avgMinutes: c.avgMinutes }, day: t.day, sessions: all.map(s => ({ fromMin: s.fromMin, toMin: s.toMin })), picked: pick?.fromMin ?? null };
  if (!pick?.id) return { ...base, sessionId: null, delay: 0, started: false, rows: [] };
  later(await tick(pick.id));
  const { session: s, rows } = await load(pick.id);
  const ids = rows.map(r => r.patientId);
  const info = ids.length ? await db.select({ id: patients.id, birthYear: patients.birthYear, relation: patients.relation, mobile: profiles.mobile }).from(patients)
    .leftJoin(profiles, eq(profiles.userId, patients.userId)).where(inArray(patients.id, ids)) : [];
  return {
    ...base, sessionId: s.id, delay: s.delayMinutes, started: hasStarted(rows, s, now),
    rows: rows.map(r => {
      const p = info.find(i => i.id === r.patientId)!, { ahead } = position(rows, r);
      return { id: r.id, token: r.token, status: r.status, name: r.name, age: t.year - p.birthYear, mobile: p.mobile, walkIn: p.relation === 'walk_in', here: Boolean(r.hereAt), travel: r.travel, startedAt: r.startedAt, wait: waitMinutes(rows, ahead, s, c.avgMinutes, now) };
    })
  };
});

const body = z.discriminatedUnion('do', [
  z.object({ do: z.enum(['arrive', 'not_here', 'no_show', 'restore', 'send_back', 'finish']), id: uuid }),
  z.object({ do: z.literal('next'), sessionId: uuid, id: uuid.optional() }),
  z.object({ do: z.literal('delay'), sessionId: uuid, minutes: z.number().int().min(0).max(240) }),
  z.object({ do: z.literal('walk_in'), name: personName, age, reason })
]);
export const POST = api({ who: [...STAFF], body, limit: ['desk', 240, 60] }, async ({ staff, body: b }) => {
  const c = staff.clinicId, who = staffName(staff);
  if (b.do === 'next') {
    const r = await callNext(c, b.sessionId, b.id);
    later(await evaluate(b.sessionId));
    await log(c, who, 'called next', r.called ? `token #${r.called.token}` : 'nobody waiting');
    return r;
  }
  if (b.do === 'delay') { later(await setDelay(c, b.sessionId, b.minutes)); await log(c, who, 'set delay', `${b.minutes} min`); return; }
  if (b.do === 'walk_in') {
    const r = await walkIn(c, { name: b.name, birthYear: birthYear(b.age), reason: b.reason });
    later(await evaluate(r.sessionId)); await log(c, who, 'added walk-in', `token #${r.token}`);
    return r;
  }
  const sid = await act(c, b.id, b.do);
  later(await evaluate(sid));
  const row = (await load(sid)).rows.find(r => r.id === b.id);
  if (!row) throw notFound();
  await log(c, who, b.do.replace('_', ' '), `token #${row.token}`);
});
