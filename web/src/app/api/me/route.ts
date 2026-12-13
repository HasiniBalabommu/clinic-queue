import { and, eq, isNull } from 'drizzle-orm';
import { z } from 'zod';
import { clinics, db, notifications, patients, profiles, staff, user } from '@/db';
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
  if (!me) return { guest: true };
  const clinicId = me.staff?.clinicId ?? me.profile?.clinicId;
  const [c] = clinicId ? await db.select().from(clinics).where(eq(clinics.id, clinicId)) : [await mainClinic()];
  const unread = await db.$count(notifications, and(eq(notifications.userId, me.id), isNull(notifications.readAt)));
  const p = me.profile;
  return {
    email: me.email, role: me.staff?.role ?? null, request: me.request, staffName: me.staff?.name ?? null, demo: c.isDemo, unread,
    pushKey: pushReady() ? env('VAPID_PUBLIC_KEY') : null,
    clinic: { name: c.name, address: c.address, phone: c.phone, email: c.email, lat: c.lat, lng: c.lng, hours: c.hours, alertAhead: c.alertAhead },
    profile: p ? { name: p.name, mobile: p.mobile, travelMinutes: p.travelMinutes, ...open<Place>(p.locationEnc, 'place:' + me.id) } : null,
    people: p ? await myPeople(me.id) : []
  };
});

export const PUT = api({ who: 'user', body: profileForm }, async ({ me, body: b }) => {
  if ((me.staff || me.request) && !me.profile) throw new AppError(409, 'is_staff', 'This email is used for clinic work. Please use a different email as a patient.', 'यह ईमेल क्लिनिक के काम के लिए है। मरीज़ के रूप में दूसरा ईमेल इस्तेमाल करें।');
  const c = me.profile ? (await db.select().from(clinics).where(eq(clinics.id, me.profile.clinicId)))[0] : await mainClinic();
  const values = {
    name: b.name, mobile: b.mobile, travelMinutes: travelMinutes(b, c),
    locationEnc: seal({ address: b.address, lat: b.lat, lng: b.lng } satisfies Place, 'place:' + me.id)
  };
  try {
    await db.transaction(async tx => {
      await tx.insert(profiles).values({ userId: me.id, clinicId: c.id, consentAt: new Date(), ...values }).onConflictDoUpdate({ target: profiles.userId, set: values });
      await tx.update(user).set({ name: b.name }).where(eq(user.id, me.id));
      const self = { name: b.name, nameKey: nameKey(b.name), birthYear: birthYear(b.age) };
      const done = await tx.update(patients).set(self).where(and(eq(patients.userId, me.id), eq(patients.relation, 'self'))).returning({ id: patients.id });
      if (!done.length) await tx.insert(patients).values({ clinicId: c.id, userId: me.id, relation: 'self', ...self });
    });
  } catch (e) {
    if (brokeRule(e, 'one_account_per_mobile')) throw new AppError(409, 'mobile_used', 'This mobile number already has an account. Log in with the email you used before.', 'इस मोबाइल नंबर से खाता पहले से है। पहले वाले ईमेल से लॉगिन करें।');
    if (brokeRule(e, 'one_person_per_account')) throw new AppError(409, 'person_exists', 'This person is already in your family list.', 'यह व्यक्ति आपकी सूची में पहले से है।');
    throw e;
  }
  for (const s of await activeSessions(me.id)) later(await evaluate(s));
  return { travelMinutes: values.travelMinutes };
});

export const DELETE = api({ who: 'user', body: z.object({ confirm: z.literal('DELETE') }), limit: ['delete', 5, 600] }, async ({ me }) => {
  if (me.staff) throw new AppError(409, 'is_staff', 'Staff accounts are removed by the clinic admin.');
  if (me.profile) await log(me.profile.clinicId, 'patient', 'deleted their account');
  await db.delete(staff).where(and(eq(staff.email, me.email), eq(staff.pending, true)));
  await db.delete(user).where(eq(user.id, me.id)); // the database removes everything linked to it
});
