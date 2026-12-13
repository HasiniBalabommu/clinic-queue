import { and, eq } from 'drizzle-orm';
import { after } from 'next/server';
import { z, type ZodType } from 'zod';
import { auditLog, clinics, db, profiles, staff, type Role } from '@/db';
import { auth } from './auth';
import { env } from './env';
import { AppError, forbidden, safeLog } from './errors';
import { ipOf, limit } from './limit';
import { deliver } from './push';
import type { Alert } from './queue';

type Staff = typeof staff.$inferSelect;
type Profile = typeof profiles.$inferSelect;
/** `request`: asked to join the clinic and not approved yet, or had their access stopped. Neither opens anything. */
export type Me = { id: string; email: string; staff: Staff | null; request: 'pending' | 'stopped' | null; profile: Profile | null };
export type Ctx<B> = { req: Request; me: Me; staff: Staff; profile: Profile; body: B; params: Record<string, string>; url: URL };

/** The clinic new patients join. */
export async function mainClinic() {
  const [c] = await db.select().from(clinics).where(eq(clinics.isDemo, false)).orderBy(clinics.createdAt).limit(1);
  if (!c) throw new AppError(503, 'no_clinic', 'The clinic is not set up yet.');
  return c;
}
export async function whoIs(headers: Headers): Promise<Me | null> {
  const s = await auth.api.getSession({ headers });
  if (!s) return null;
  const email = s.user.email.toLowerCase();
  let [st] = await db.select().from(staff).where(eq(staff.email, email));
  // the first admin is named in the server settings; everyone else is added or approved by an admin
  if ((!st || st.pending) && s.user.emailVerified && email === env('ADMIN_EMAIL').toLowerCase()) {
    const c = await mainClinic();
    [st] = await db.insert(staff).values({ clinicId: c.id, email, name: s.user.name || 'Admin', role: 'admin' }).onConflictDoUpdate({ target: staff.email, set: { role: 'admin', active: true, pending: false } }).returning();
  }
  const [p] = await db.select().from(profiles).where(eq(profiles.userId, s.user.id));
  return { id: s.user.id, email, staff: st?.active ? st : null, request: !st || st.active ? null : st.pending ? 'pending' : 'stopped', profile: p ?? null };
}
const sameSite = (req: Request) => {
  const origin = req.headers.get('origin');
  try { return Boolean(origin) && new URL(origin!).host === (req.headers.get('x-forwarded-host') || req.headers.get('host')); } catch { return false; }
};
export const fail = (e: unknown) => {
  if (e instanceof AppError) return Response.json({ error: e.code, en: e.en, hi: e.hi }, { status: e.status });
  if (e instanceof z.ZodError) return Response.json({ error: 'invalid', en: e.issues[0]?.message || 'Please check the form.', hi: 'कृपया फ़ॉर्म जाँचें।' }, { status: 400 });
  console.error('[api]', safeLog(e));
  return Response.json({ error: 'server', en: 'Something went wrong. Please try again.', hi: 'कुछ गड़बड़ हुई। फिर कोशिश करें।' }, { status: 500 });
};

/**
 * Every address under /api goes through here: who is asking, whether they may, a valid form, and requests from our own pages only.
 * `who`: 'anyone', 'user' (logged in), 'patient' (finished signup) or a list of staff roles.
 */
export function api<B = undefined>(o: { who: 'anyone' | 'user' | 'patient' | Role[]; body?: ZodType<B>; limit?: [string, number, number] }, fn: (c: Ctx<B>) => Promise<unknown>) {
  return async (req: Request, extra: { params: Promise<any> }) => {
    try {
      const write = req.method !== 'GET';
      if (write && !sameSite(req)) throw forbidden();
      const me = o.who === 'anyone' ? null : await whoIs(req.headers);
      if (o.who !== 'anyone') {
        if (!me) throw new AppError(401, 'login', 'Please log in.', 'कृपया लॉगिन करें।');
        if (o.who === 'patient' && !me.profile) throw new AppError(403, 'no_profile', 'Please finish signing up first.', 'पहले साइन अप पूरा करें।');
        if (Array.isArray(o.who) && (!me.staff || !o.who.includes(me.staff.role))) throw forbidden();
      }
      if (o.limit) await limit(o.limit[0], me?.id || ipOf(req), o.limit[1], o.limit[2]);
      else if (write) await limit('write', me?.id || ipOf(req), 120, 60);
      let body = undefined as B;
      if (o.body) {
        if (Number(req.headers.get('content-length') || 0) > 4_400_000) throw new AppError(413, 'too_big', 'That file is too big.', 'फ़ाइल बहुत बड़ी है।');
        body = o.body.parse(await req.json().catch(() => ({})));
      }
      const r = await fn({ req, me: me!, staff: me?.staff as Staff, profile: me?.profile as Profile, body, params: await extra.params, url: new URL(req.url) });
      return r instanceof Response ? r : Response.json(r ?? { ok: true }, { headers: { 'Cache-Control': 'private, no-store' } });
    } catch (e) { return fail(e); }
  };
}
/** Sends browser notifications after the reply, so nobody waits for them. */
export const later = (alerts: Alert[]) => { if (alerts.length) after(() => deliver(alerts)); };
export const log = (clinicId: string, actor: string, action: string, target = '') => db.insert(auditLog).values({ clinicId, actor, action, target });
export const staffName = (s: Staff) => `${s.name} (${s.role})`;
export const isUuid = (s: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(s);
