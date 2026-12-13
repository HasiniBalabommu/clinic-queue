// Prints a fresh set of secret keys for a live site. Keep DATA_KEY safe: without it, saved addresses and reasons cannot be read.
import { randomBytes } from 'node:crypto';
import * as webpush from 'web-push';
export function makeKeys() {
  const v = webpush.generateVAPIDKeys();
  return {
    BETTER_AUTH_SECRET: randomBytes(32).toString('base64url'), DATA_KEY: randomBytes(32).toString('base64'),
    VAPID_PUBLIC_KEY: v.publicKey, VAPID_PRIVATE_KEY: v.privateKey, CRON_SECRET: randomBytes(24).toString('base64url')
  };
}
if (process.argv[1]?.endsWith('keys.mjs')) for (const [k, v] of Object.entries(makeKeys())) console.log(`${k}=${v}`);
