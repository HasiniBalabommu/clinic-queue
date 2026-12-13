/** Safety lock: a live site must not start with missing or test settings. */
export function register() {
  if (process.env.NODE_ENV !== 'production' || process.env.NEXT_RUNTIME === 'edge') return;
  const bad: string[] = [];
  if (!process.env.DATABASE_URL) bad.push('DATABASE_URL is missing');
  if ((process.env.BETTER_AUTH_SECRET || '').length < 32) bad.push('BETTER_AUTH_SECRET is missing or too short');
  if (Buffer.from(process.env.DATA_KEY || '', 'base64').length !== 32) bad.push('DATA_KEY must be 32 bytes in base64');
  const url = process.env.BETTER_AUTH_URL || '';
  if (!/^https:\/\//.test(url) && !/^http:\/\/localhost(:\d+)?$/.test(url)) bad.push('BETTER_AUTH_URL must be the https address of the site');
  if (bad.length) throw new Error('Clinic Queue cannot start:\n- ' + bad.join('\n- '));
}
