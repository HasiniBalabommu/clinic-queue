import { auth } from '@/lib/auth';
import { fail, whoIs } from '@/lib/api';
import { AppError, forbidden, notFound } from '@/lib/errors';
import { ipOf, limit } from '@/lib/limit';

// Only what the site uses is reachable. Everything else the login library offers stays off.
const POST_OK = ['sign-in/email', 'sign-out', 'revoke-sessions', 'change-password'];

export async function POST(req: Request) {
  try {
    const path = new URL(req.url).pathname.replace(/^\/api\/auth\//, '');
    if (!POST_OK.includes(path)) throw notFound();
    if (path === 'sign-in/email') {
      const b = await req.clone().json().catch(() => ({}));
      // slows down guessing. Mostly counted per place, so a stranger cannot lock the clinic out by guessing its username
      const who = String(b.email || '').trim().toLowerCase();
      await limit('login', who + '|' + ipOf(req), 10, 900); await limit('login-all', who, 150, 900);
    }
    if (path === 'change-password') {
      const me = await whoIs(req.headers); // clinic logins are shared, so only the doctor changes those, in Clinic settings
      if (!me) throw new AppError(401, 'login', 'Please log in.', 'कृपया लॉगिन करें।');
      if (!me.profile || me.email.endsWith('.invalid')) throw forbidden();
    }
    return await auth.handler(req);
  } catch (e) { return fail(e); }
}
