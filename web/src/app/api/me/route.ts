import { and, eq, isNull } from 'drizzle-orm';
import { z } from 'zod';
import { clinics, db, notifications, patients, profiles, user } from '@/db';
import { api, later, log, mainClinic, whoIs } from '@/lib/api';
import { open, seal } from '@/lib/crypto';
import { env } from '@/lib/env';
import { AppError } from '@/lib/errors';
import { birthYear, profileForm } from '@/lib/forms';
import { activeSessions, myPeople } from '@/lib/patient';
import { pushReady } from '@/lib/push';
import { brokeRule, evaluate, nameKey } from '@/lib/queue';
import { travelMinutes } from '@/lib/travel';

type Place = { address: string; lat: number; lng: number };

/** Visitors who are not logged in get a plain answer, not an error. */
export const GET = api({ who: 'anyone' }, async ({ req }) => {
  const me = await whoIs(req.headers);
  if (!me) { const c = await mainClinic(); return { guest: true, start: { lat: c.lat, lng: c.lng } }; } // where the sign-up map opens
  const clinicId = me.staff?.clinicId ?? me.profile?.clinicId;
  const [c] = clinicId ? await db.select().from(clinics).where(eq(clinics.id, clinicId)) : [await mainClinic()];
  const unread = await db.$count(notifications, and(eq(notifications.userId, me.id), isNull(notifications.readAt)));
  const p = me.profile;
  return {
    email: me.email, role: me.staff?.role ?? null, staffName: me.staff?.name ?? null, demo: c.isDemo, unread,
    pushKey: pushReady() ? env('VAPID_PUBLIC_KEY') : null,
    clinic: { name: c.name, address: c.address, phone: c.phone, email: c.email, lat: c.lat, lng: c.lng, hours: c.hours, alertAhead: c.alertAhead },
    profile: p ? { name: p.name, mobile: p.mobile, travelMinutes: p.travelMinutes, ...open<Place>(p.locationEnc, 'place:' + me.id) } : null,
    people: p ? await myPeople(me.id) : []
  };
});

export const PUT = api({ who: 'patient', body: profileForm }, async ({ me, profile, body: b }) => {
  const [c] = await db.select().from(clinics).where(eq(clinics.id, profile.clinicId));
  const values = {
    name: b.name, mobile: b.mobile, travelMinutes: travelMinutes(b, c),
    locationEnc: seal({ address: b.address, lat: b.lat, lng: b.lng } satisfies Place, 'place:' + me.id)
  };
  try {
    await db.transaction(async tx => {
      await tx.update(profiles).set(values).where(eq(profiles.userId, me.id));
      await tx.update(user).set({ name: b.name }).where(eq(user.id, me.id));
      await tx.update(patients).set({ name: b.name, nameKey: nameKey(b.name), birthYear: birthYear(b.age) }).where(and(eq(patients.userId, me.id), eq(patients.relation, 'self')));
    });
  } catch (e) {
    if (brokeRule(e, 'one_account_per_mobile')) throw new AppError(409, 'mobile_used', 'This mobile number already has an account. Log in with the email you used before.', 'इस मोबाइल नंबर से खाता पहले से है। पहले वाले ईमेल से लॉगिन करें।');
    if (brokeRule(e, 'one_person_per_account')) throw new AppError(409, 'person_exists', 'This person is already in your family list.', 'यह व्यक्ति आपकी सूची में पहले से है।');
    throw e;
  }
  for (const s of await activeSessions(me.id)) later(await evaluate(s));
  return { travelMinutes: values.travelMinutes };
});

export const DELETE = api({ who: 'patient', body: z.object({ confirm: z.literal('DELETE') }), limit: ['delete', 5, 600] }, async ({ me, profile }) => {
  await log(profile.clinicId, 'patient', 'deleted their account');
  await db.delete(user).where(eq(user.id, me.id)); // the database removes everything linked to it
});
