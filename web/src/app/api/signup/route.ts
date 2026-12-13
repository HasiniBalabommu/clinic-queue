import { hashPassword } from 'better-auth/crypto';
import { db, patients, profiles } from '@/db';
import { addLogin } from '@/lib/accounts';
import { api, mainClinic } from '@/lib/api';
import { auth } from '@/lib/auth';
import { seal } from '@/lib/crypto';
import { AppError } from '@/lib/errors';
import { birthYear, signupForm } from '@/lib/forms';
import { brokeRule, nameKey } from '@/lib/queue';
import { travelMinutes } from '@/lib/travel';

/** One form makes the login, the details and the person's own patient record together, or none of them. Then it logs them in. */
export const POST = api({ who: 'anyone', body: signupForm, limit: ['signup', 20, 3600] }, async ({ req, body: b }) => {
  const c = await mainClinic(), hash = await hashPassword(b.password);
  try {
    await db.transaction(async tx => {
      const id = await addLogin(tx, { email: b.email, name: b.name, hash });
      await tx.insert(profiles).values({ userId: id, clinicId: c.id, name: b.name, mobile: b.mobile, travelMinutes: travelMinutes(b, c), consentAt: new Date(), locationEnc: seal({ address: b.address, lat: b.lat, lng: b.lng }, 'place:' + id) });
      await tx.insert(patients).values({ clinicId: c.id, userId: id, relation: 'self', name: b.name, nameKey: nameKey(b.name), birthYear: birthYear(b.age) });
    });
  } catch (e) {
    if (brokeRule(e, 'user_email_unique')) throw new AppError(409, 'email_used', 'This email already has an account. Please log in instead.', 'इस ईमेल से खाता पहले से है। कृपया लॉगिन करें।');
    if (brokeRule(e, 'one_account_per_mobile')) throw new AppError(409, 'mobile_used', 'This mobile number already has an account. Log in with the email you used before.', 'इस मोबाइल नंबर से खाता पहले से है। पहले वाले ईमेल से लॉगिन करें।');
    throw e;
  }
  return auth.api.signInEmail({ body: { email: b.email, password: b.password }, headers: req.headers, asResponse: true });
});
