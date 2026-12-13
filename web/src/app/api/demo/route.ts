import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { clinics, db } from '@/db';
import { api, whoIs } from '@/lib/api';
import { createDemo, demoLogin, DEMO_ROLES } from '@/lib/demo';
import { ipOf, limit } from '@/lib/limit';

export const POST = api({ who: 'anyone', body: z.object({ as: z.enum(DEMO_ROLES), fresh: z.boolean().optional() }), limit: ['demo-switch', 60, 600] }, async ({ req, body }) => {
  const me = await whoIs(req.headers);
  let id = me?.staff?.clinicId ?? me?.profile?.clinicId;
  if (id) { const [c] = await db.select({ d: clinics.isDemo }).from(clinics).where(eq(clinics.id, id)); if (!c?.d) id = undefined; }
  if (!id || body.fresh) { await limit('demo-new', ipOf(req), 8, 3600); id = await createDemo(); }
  const r = await demoLogin(id, body.as, req.headers);
  return r.ok ? r : demoLogin(await createDemo(), body.as, req.headers); // a demo made by an older version of the site
});
