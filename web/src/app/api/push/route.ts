import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db, pushSubscriptions } from '@/db';
import { api } from '@/lib/api';
import { isPushEndpoint } from '@/lib/push';

const sub = z.object({ endpoint: z.string().max(1000).refine(isPushEndpoint, 'This browser is not supported.'), keys: z.object({ p256dh: z.string().max(200), auth: z.string().max(100) }), lang: z.enum(['en', 'hi']) });
export const POST = api({ who: 'user', body: sub }, async ({ me, body: b }) => {
  const v = { userId: me.id, p256dh: b.keys.p256dh, auth: b.keys.auth, lang: b.lang };
  await db.insert(pushSubscriptions).values({ endpoint: b.endpoint, ...v }).onConflictDoUpdate({ target: pushSubscriptions.endpoint, set: v });
});
export const DELETE = api({ who: 'user', body: z.object({ endpoint: z.string() }) }, async ({ me, body }) => {
  await db.delete(pushSubscriptions).where(and(eq(pushSubscriptions.userId, me.id), eq(pushSubscriptions.endpoint, body.endpoint)));
});
