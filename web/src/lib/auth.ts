import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { emailOTP } from 'better-auth/plugins';
import { nextCookies } from 'better-auth/next-js';
import { db } from '@/db';
import * as schema from '@/db/schema';
import { safeLog } from './errors';
import { sendCode } from './mail';

export const auth = betterAuth({
  appName: 'Clinic Queue',
  baseURL: process.env.BETTER_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET,
  telemetry: { enabled: false },
  // the library's own messages can quote emails, so only cleaned text is logged
  logger: { level: 'warn', log: (level, message, ...more) => console[level === 'error' ? 'error' : 'warn']('[auth]', safeLog(new Error(String(message))), ...more.filter(x => x instanceof Error).map(safeLog)) },
  database: drizzleAdapter(db, { provider: 'pg', schema }),
  session: { expiresIn: 60 * 60 * 24 * 30, updateAge: 60 * 60 * 24 },
  rateLimit: {
    enabled: true, storage: 'database', window: 60, max: 60,
    customRules: { '/sign-in/email-otp': { window: 300, max: 20 }, '/email-otp/send-verification-otp': { window: 300, max: 10 } }
  },
  plugins: [
    emailOTP({
      otpLength: 6, expiresIn: 300, allowedAttempts: 5, storeOTP: 'hashed',
      async sendVerificationOTP({ email, otp }) { await sendCode(email, otp); }
    }),
    nextCookies()
  ]
});
