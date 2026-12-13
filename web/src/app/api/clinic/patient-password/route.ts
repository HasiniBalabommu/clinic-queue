import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db, profiles, user } from '@/db';
import { newPassword, setPassword } from '@/lib/accounts';
import { api, log, staffName } from '@/lib/api';
import { AppError } from '@/lib/errors';
import { loginEmail } from '@/lib/forms';

/** For a patient who forgot their password. The doctor checks who they are, then gives them the new one. Always recorded. */
export const POST = api({ who: ['doctor'], body: z.object({ email: loginEmail }), limit: ['patient-password', 20, 3600] }, async ({ staff, body }) => {
  const [p] = await db.select({ id: user.id }).from(user).innerJoin(profiles, eq(profiles.userId, user.id)).where(and(eq(user.email, body.email), eq(profiles.clinicId, staff.clinicId)));
  if (!p) throw new AppError(404, 'no_patient', 'No patient account uses this email.', 'इस ईमेल से कोई मरीज़ खाता नहीं है।');
  const password = newPassword();
  await setPassword(p.id, password);
  await log(staff.clinicId, staffName(staff), "gave a patient a new password");
  return { password };
});
