import { eq, inArray } from 'drizzle-orm';
import * as webpush from 'web-push';
import { env } from './env';
import { db, pushSubscriptions } from '@/db';
import { alertText } from './words';
import type { Alert } from './queue';

export const pushReady = () => Boolean(env('VAPID_PUBLIC_KEY') && env('VAPID_PRIVATE_KEY'));

/** Only real browser push services, so nobody can make our server call other addresses. */
const HOSTS = ['fcm.googleapis.com', 'updates.push.services.mozilla.com', 'web.push.apple.com'];
export function isPushEndpoint(url: string) {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && !u.port && !u.username && (HOSTS.includes(u.hostname) || u.hostname.endsWith('.notify.windows.com') || u.hostname.endsWith('.push.apple.com'));
  } catch { return false; }
}
/** Sends browser notifications. The alert is already saved on the site, so a failure here loses nothing. */
export async function deliver(alerts: Alert[]) {
  if (!alerts.length || !pushReady()) return;
  const subject = /^https:/.test(process.env.BETTER_AUTH_URL || '') ? process.env.BETTER_AUTH_URL! : 'mailto:admin@example.com';
  webpush.setVapidDetails(subject, env('VAPID_PUBLIC_KEY'), env('VAPID_PRIVATE_KEY'));
  const subs = await db.select().from(pushSubscriptions).where(inArray(pushSubscriptions.userId, [...new Set(alerts.map(a => a.userId))]));
  await Promise.allSettled(alerts.flatMap(a => subs.filter(s => s.userId === a.userId).map(async s => {
    const { title, body } = alertText(a.kind, a.data, s.lang === 'hi' ? 'hi' : 'en');
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        JSON.stringify({ title, body, tag: a.appointmentId + a.kind, url: a.kind === 'prescription' ? '/visits' : '/home' }), { TTL: 1800, urgency: 'high', timeout: 5000 });
    } catch (e: any) {
      if (e?.statusCode === 404 || e?.statusCode === 410) await db.delete(pushSubscriptions).where(eq(pushSubscriptions.id, s.id));
    }
  })));
}
