import { and, eq } from 'drizzle-orm';
import { db, staff } from '@/db';
import { api, log, mainClinic } from '@/lib/api';
import { AppError } from '@/lib/errors';
import { joinForm } from '@/lib/forms';

/** Clinic sign-up. It opens nothing by itself: the owner must approve it, or any visitor could read patient details. */
export const POST = api({ who: 'user', body: joinForm, limit: ['join', 5, 3600] }, async ({ me, body }) => {
  if (me.profile) throw new AppError(409, 'is_patient', 'This email is already a patient account. Please use a different email for clinic work.', 'यह ईमेल मरीज़ के खाते में है। क्लिनिक के काम के लिए दूसरा ईमेल इस्तेमाल करें।');
  const c = await mainClinic();
  const [s] = await db.insert(staff).values({ ...body, clinicId: c.id, email: me.email, active: false, pending: true }).onConflictDoNothing().returning();
  if (!s) throw new AppError(409, 'asked', 'This email has already been used to ask, or already has staff access.', 'इस ईमेल से पहले ही अनुरोध हो चुका है।');
  await log(c.id, s.name, 'asked to join as staff', s.role);
});
/** Takes the request back, so the same email can be used as a patient. */
export const DELETE = api({ who: 'user' }, async ({ me }) => {
  await db.delete(staff).where(and(eq(staff.email, me.email), eq(staff.pending, true)));
});
