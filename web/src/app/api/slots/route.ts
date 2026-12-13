import { and, eq, gte } from 'drizzle-orm';
import { clinics, daySessions, db } from '@/db';
import { api } from '@/lib/api';
import { ACTIVE, load, waitMinutes } from '@/lib/queue';
import { istNow, openSlots } from '@/lib/time';

export const GET = api({ who: 'patient' }, async ({ profile }) => {
  const now = new Date();
  const [c] = await db.select().from(clinics).where(eq(clinics.id, profile.clinicId));
  const made = await db.select().from(daySessions).where(and(eq(daySessions.clinicId, c.id), gte(daySessions.day, istNow(now).day)));
  return Promise.all(openSlots(c.hours, now).map(async s => {
    const d = made.find(m => m.day === s.day && m.fromMin === s.fromMin);
    const rows = d ? (await load(d.id)).rows : [];
    const waiting = rows.filter(r => ACTIVE.includes(r.status)).length;
    const wait = waitMinutes(rows, waiting, { day: s.day, fromMin: s.fromMin, delayMinutes: d?.delayMinutes ?? 0 }, c.avgMinutes, now);
    return { ...s, waiting, left: Math.max(0, c.maxTokens - (d?.lastToken ?? 0)), turnAt: now.getTime() + wait * 60_000 };
  }));
});
