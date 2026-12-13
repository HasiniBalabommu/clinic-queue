import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { nextCookies } from 'better-auth/next-js';
import { db } from '@/db';
import * as schema from '@/db/schema';
import { safeLog } from './errors';

export const auth = betterAuth({
  appName: 'Clinic Queue',
  baseURL: process.env.BETTER_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET,
  telemetry: { enabled: false },
  // the library's own messages can quote emails, so only cleaned text is logged
  logger: { level: 'warn', log: (level, message, ...more) => console[level === 'error' ? 'error' : 'warn']('[auth]', safeLog(new Error(String(message))), ...more.filter(x => x instanceof Error).map(safeLog)) },
  database: drizzleAdapter(db, { provider: 'pg', schema }),
  session: { expiresIn: 60 * 60 * 24 * 30, updateAge: 60 * 60 * 24 },
  // accounts are made only by our own sign-up, which also takes the patient's details
  emailAndPassword: { enabled: true, disableSignUp: true, minPasswordLength: 8, maxPasswordLength: 128 },
  rateLimit: { enabled: true, storage: 'database', window: 60, max: 60, customRules: { '/sign-in/email': { window: 300, max: 30 }, '/change-password': { window: 300, max: 10 } } },
  plugins: [nextCookies()]
});
