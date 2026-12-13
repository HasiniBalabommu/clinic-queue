import { describe, expect, it } from 'vitest';
import { open, seal } from '@/lib/crypto';
import { env } from '@/lib/env';
import { fileType, loginEmail, mobile, staffForm } from '@/lib/forms';
import { isPushEndpoint } from '@/lib/push';
import { waitMinutes, type Row } from '@/lib/queue';
import { istNow, openSlots } from '@/lib/time';
import { travelMinutes } from '@/lib/travel';
import { alertText, waitText } from '@/lib/words';

describe('rules', () => {
  it('opens sealed data only in its own record, and notices changes', () => {
    const s = seal({ a: 'पता' }, 'place:1');
    expect(open(s, 'place:1')).toEqual({ a: 'पता' });
    expect(() => open(s, 'place:2')).toThrow();
    const bad = Buffer.from(s); bad[bad.length - 1] ^= 1; expect(() => open(bad, 'place:1')).toThrow();
  });
  it('uses India time on any server', () => {
    expect(istNow(new Date('2026-01-04T19:00:00Z'))).toMatchObject({ day: '2026-01-05', min: 30 });
    const h = [{ days: [1], from: '10:00', to: '13:00' }];
    expect(openSlots(h, new Date('2026-01-05T12:59:00+05:30'), 0)).toHaveLength(1);
    expect(openSlots(h, new Date('2026-01-05T13:00:00+05:30'), 0)).toHaveLength(0);
  });
  it('cleans mobile numbers', () => {
    for (const s of ['9876543210', '+91 98765 43210', '09876543210']) expect(mobile.parse(s)).toBe('9876543210');
    for (const s of ['12345', '1234567890', '']) expect(mobile.safeParse(s).success).toBe(false);
  });
  it('forgives spaces, line breaks and quotes pasted into a setting', () => {
    process.env.TEST_PASTE = ' "abc=d"\n'; expect(env('TEST_PASTE')).toBe('abc=d'); delete process.env.TEST_PASTE; expect(env('TEST_PASTE')).toBe('');
  });
  it('keeps patient emails and clinic usernames apart', () => {
    expect(loginEmail.parse(' Asha@Test.dev ')).toBe('asha@test.dev');
    for (const s of ['owner@clinic.invalid', 'OWNER@CLINIC.INVALID ', 'patient.x@demo.invalid', 'nope']) expect(loginEmail.safeParse(s).success, s).toBe(false);
    const f = { name: 'Meena', password: 'long enough', role: 'reception' };
    expect(staffForm.parse({ ...f, username: ' Desk.1 ' }).username).toBe('desk.1');
    for (const username of ['a@b', 'x y z', 'ab', '']) expect(staffForm.safeParse({ ...f, username }).success, username).toBe(false);
  });
  it('gives longer trips for farther homes', () => {
    const c = { lat: 12.97, lng: 77.6 };
    expect(travelMinutes({ lat: 12.975, lng: 77.6 }, c)).toBeLessThan(travelMinutes({ lat: 13.1, lng: 77.7 }, c));
  });
  it('learns from real visit times', () => {
    const now = new Date('2026-01-05T11:00:00+05:30'), s = { day: '2026-01-05', fromMin: 600, delayMinutes: 0 };
    const done = [1, 2, 3].map(t => ({ id: '' + t, token: t, status: 'done', startedAt: new Date(now.getTime() - 90 * 60_000), endedAt: new Date(now.getTime() - 70 * 60_000) })) as Row[];
    expect(waitMinutes([], 2, s, 10, now)).toBe(20); expect(waitMinutes(done, 2, s, 10, now)).toBe(30);
  });
  it('accepts only real pictures and PDFs, and real push services', () => {
    expect(fileType(Buffer.from('%PDF-1.7'))).toBe('application/pdf'); expect(fileType(Buffer.from('<script>'))).toBeNull();
    expect(isPushEndpoint('https://fcm.googleapis.com/fcm/send/x')).toBe(true);
    for (const u of ['http://fcm.googleapis.com/x', 'https://169.254.169.254/', 'https://fcm.googleapis.com.evil.com/', 'https://evil.com/notify.windows.com']) expect(isPushEndpoint(u)).toBe(false);
  });
  it('writes alerts in both languages', () => {
    expect(waitText(75, 'en')).toBe('1 hr 15 min');
    for (const k of ['booked', 'leave_now', 'next', 'your_turn', 'delay', 'prescription']) for (const l of ['en', 'hi'] as const) { const a = alertText(k, { token: 5, name: 'A', minutes: 20 }, l); expect(a.title && a.body).toBeTruthy(); }
  });
});
