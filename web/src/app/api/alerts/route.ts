import { and, desc, eq, isNull } from 'drizzle-orm';
import { db, notifications } from '@/db';
import { api } from '@/lib/api';

export const GET = api({ who: 'user' }, ({ me }) =>
  db.select({ id: notifications.id, kind: notifications.kind, data: notifications.data, at: notifications.createdAt, readAt: notifications.readAt })
    .from(notifications).where(eq(notifications.userId, me.id)).orderBy(desc(notifications.createdAt)).limit(30));
export const POST = api({ who: 'user' }, async ({ me }) => {
  await db.update(notifications).set({ readAt: new Date() }).where(and(eq(notifications.userId, me.id), isNull(notifications.readAt)));
});
