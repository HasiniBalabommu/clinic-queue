import { timingSafeEqual } from 'node:crypto';
import { env } from '@/lib/env';
import { eq } from 'drizzle-orm';
import { daySessions, db } from '@/db';
import { api, later } from '@/lib/api';
import { notFound } from '@/lib/errors';
import { tick } from '@/lib/queue';
import { istNow } from '@/lib/time';

/** A free timer service can call this every minute, so alerts go out even when nobody has the site open. */
export const GET = api({ who: 'anyone' }, async ({ req }) => {
  const want = Buffer.from('Bearer ' + env('CRON_SECRET')), got = Buffer.from(req.headers.get('authorization') || '');
  if (!env('CRON_SECRET') || want.length !== got.length || !timingSafeEqual(want, got)) throw notFound();
  const list = await db.select({ id: daySessions.id }).from(daySessions).where(eq(daySessions.day, istNow().day));
  let sent = 0;
  for (const s of list) { const a = await tick(s.id); sent += a.length; later(a); }
  return { sessions: list.length, alerts: sent };
});
