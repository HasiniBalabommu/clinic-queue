import { api } from '@/lib/api';
import { readRx } from '@/lib/rx';
export const GET = api({ who: 'user' }, async ({ me, params }) => (await readRx(me, params.id)).view);
