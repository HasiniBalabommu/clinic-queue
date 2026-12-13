import { api } from '@/lib/api';
import { myVisits } from '@/lib/patient';
export const GET = api({ who: 'patient' }, ({ me }) => myVisits(me.id));
