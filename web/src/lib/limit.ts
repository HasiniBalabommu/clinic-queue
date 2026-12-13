import { sql } from 'drizzle-orm';
import { createHash } from 'node:crypto';
import { db } from '@/db';
import { AppError } from './errors';

const hash = (s: string) => createHash('sha256').update(s + process.env.BETTER_AUTH_SECRET).digest('base64url').slice(0, 32);
export const ipOf = (req: Request) => (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'local';

/** Counts in the database, so the limit holds however many servers are running. */
export async function limit(name: string, who: string, max: number, seconds: number) {
  const key = name + ':' + hash(who);
  const r = await db.execute<{ count: number }>(sql`
    insert into limits (key, count, reset_at) values (${key}, 1, now() + make_interval(secs => ${seconds}))
    on conflict (key) do update set
      count = case when limits.reset_at < now() then 1 else limits.count + 1 end,
      reset_at = case when limits.reset_at < now() then excluded.reset_at else limits.reset_at end
    returning count`);
  if (Number(r.rows[0].count) > max)
    throw new AppError(429, 'too_many', 'Too many tries. Please wait a few minutes and try again.', 'बहुत बार कोशिश हुई। कुछ मिनट बाद फिर कोशिश करें।');
}
