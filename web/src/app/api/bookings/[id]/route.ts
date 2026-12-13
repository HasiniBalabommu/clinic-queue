import { api, isUuid, later } from '@/lib/api';
import { notFound } from '@/lib/errors';
import { cancelOwn, evaluate, sayHere } from '@/lib/queue';

/** The patient says they have reached the clinic. Reception still has to confirm it. */
export const PATCH = api({ who: 'patient' }, async ({ me, params }) => {
  if (!isUuid(params.id)) throw notFound();
  await sayHere(me.id, params.id);
});
export const DELETE = api({ who: 'patient' }, async ({ me, params }) => {
  if (!isUuid(params.id)) throw notFound();
  later(await evaluate(await cancelOwn(me.id, params.id)));
});
