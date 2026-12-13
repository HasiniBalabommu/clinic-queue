import { api, later } from '@/lib/api';
import { bookingForm } from '@/lib/forms';
import { activeSessions, myQueues } from '@/lib/patient';
import { book, evaluate, tick } from '@/lib/queue';

export const GET = api({ who: 'patient' }, async ({ me }) => {
  for (const s of await activeSessions(me.id)) later(await tick(s));
  return myQueues(me.id);
});
export const POST = api({ who: 'patient', body: bookingForm, limit: ['book', 10, 600] }, async ({ me, body }) => {
  const r = await book(me.id, body);
  later(await evaluate(r.sessionId));
  return r;
});
