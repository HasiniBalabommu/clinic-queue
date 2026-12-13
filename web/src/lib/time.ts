import type { Hours } from '@/db/schema';

// Clinics run on India time (UTC+5:30, no daylight saving) wherever the server is.
const IST = 330 * 60_000;

export function istNow(now = new Date()) {
  const d = new Date(now.getTime() + IST);
  return { day: d.toISOString().slice(0, 10), min: d.getUTCHours() * 60 + d.getUTCMinutes(), year: d.getUTCFullYear() };
}
/** The exact moment of `min` minutes after midnight, India time. */
export const istMoment = (day: string, min: number) => new Date(Date.parse(day + 'T00:00:00Z') - IST + min * 60_000);
export const addDays = (day: string, n: number) => new Date(Date.parse(day + 'T00:00:00Z') + n * 86_400_000).toISOString().slice(0, 10);
export const weekday = (day: string) => new Date(day + 'T00:00:00Z').getUTCDay();
export const toMin = (hm: string) => { const [h, m] = hm.split(':').map(Number); return h * 60 + m; };

export type Slot = { day: string; fromMin: number; toMin: number };
export function slotsOn(hours: Hours[], day: string): Slot[] {
  const w = weekday(day);
  return hours.filter(h => h.days.includes(w)).map(h => ({ day, fromMin: toMin(h.from), toMin: toMin(h.to) })).sort((a, b) => a.fromMin - b.fromMin);
}
/** Sessions people can still book: the rest of today and the next `days` days. */
export function openSlots(hours: Hours[], now = new Date(), days = 3): Slot[] {
  const t = istNow(now);
  return Array.from({ length: days + 1 }, (_, i) => slotsOn(hours, addDays(t.day, i))).flat()
    .filter(s => s.day > t.day || s.toMin > t.min);
}
