import { auth } from '@/lib/auth';
import { fail } from '@/lib/api';
import { AppError, notFound } from '@/lib/errors';
import { limit } from '@/lib/limit';
import { mailReady, mailWatch, testCodes } from '@/lib/mail';

// Only what the site uses is reachable. Everything else the login library offers stays off.
const POST_OK = ['email-otp/send-verification-otp', 'sign-in/email-otp', 'sign-out', 'revoke-sessions'];

export async function POST(req: Request) {
  try {
    const path = new URL(req.url).pathname.replace(/^\/api\/auth\//, '');
    if (!POST_OK.includes(path)) throw notFound();
    if (path.startsWith('email-otp/')) {
      const b = await req.clone().json().catch(() => ({}));
      const email = String(b.email || '').trim().toLowerCase();
      if (b.type !== 'sign-in' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.endsWith('.invalid')) throw new AppError(400, 'bad_email', 'Please enter a valid email address.', 'कृपया सही ईमेल डालें।');
      if (!mailReady() && !testCodes()) throw new AppError(503, 'no_mail', 'Email login is not switched on yet. You can try the demo.', 'ईमेल लॉगिन अभी चालू नहीं है। डेमो देख सकते हैं।');
      await limit('code-email', email, 5, 900);
    }
    const watch = { failed: false }, res = await mailWatch.run(watch, () => auth.handler(req));
    if (watch.failed) throw new AppError(502, 'mail_failed', 'We could not send the email. Please try again in a few minutes.', 'ईमेल नहीं भेज पाए। कुछ मिनट बाद फिर कोशिश करें।');
    return res;
  } catch (e) { return fail(e); }
}
