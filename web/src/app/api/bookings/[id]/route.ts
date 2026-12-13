import { api, isUuid, later } from '@/lib/api';
import { notFound } from '@/lib/errors';
import { cancelOwn, evaluate } from '@/lib/queue';

export const DELETE = api({ who: 'patient' }, async ({ me, params }) => {
  if (!isUuid(params.id)) throw notFound();
  later(await evaluate(await cancelOwn(me.id, params.id)));
});
