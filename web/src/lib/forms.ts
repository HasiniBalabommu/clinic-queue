import { z } from 'zod';
import { istNow } from './time';

const clean = (max: number, what: string, min = 1) => z.string().trim().min(min, `Please enter ${what}.`).max(max, `Please make ${what} shorter.`);
export const mobile = z.string().transform(s => s.replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, '')).refine(s => /^[6-9]\d{9}$/.test(s), 'Please enter a valid 10-digit mobile number.');
export const age = z.number('Please enter the age in years.').int('Please enter the age in whole years.').min(0, 'Please enter a valid age.').max(120, 'Please enter a valid age.');
export const birthYear = (a: number) => istNow().year - a;
export const personName = clean(60, 'the name', 2);
export const reason = clean(300, 'the reason for the visit', 2);
export const point = { lat: z.number('Please set the place on the map.').min(-90).max(90), lng: z.number('Please set the place on the map.').min(-180).max(180) };
export const uuid = z.uuid();
export const day = z.string().regex(/^\d{4}-\d\d-\d\d$/);

export const profileForm = z.object({
  name: personName, mobile, age, address: clean(300, 'your address', 5), ...point,
  consent: z.literal(true, 'Please agree to the privacy notice to continue.')
});
export const person = z.object({ name: personName, age, relation: z.enum(['self', 'child', 'spouse', 'parent', 'sibling', 'other']) });
export const bookingForm = z.object({ day, fromMin: z.number().int().min(0).max(1439), people: z.array(z.object({ patientId: uuid, reason })).min(1, 'Choose who the visit is for.').max(8) });
const hm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Please enter a valid time.');
export const clinicForm = z.object({
  name: clean(80, 'the clinic name', 2), address: z.string().trim().max(200), phone: z.string().trim().max(20), email: z.union([z.literal(''), z.email('Please enter a valid email.')]), ...point,
  avgMinutes: z.number().int().min(2).max(90), alertAhead: z.number().int().min(1).max(15),
  bufferMinutes: z.number().int().min(0).max(60), maxTokens: z.number().int().min(1).max(500),
  hours: z.array(z.object({ days: z.array(z.number().int().min(0).max(6)).min(1, 'Pick at least one day for each session.'), from: hm, to: hm }).refine(h => h.from < h.to, 'Each session must end after it starts.')).min(1, 'Add at least one session.').max(10)
});
export const password = z.string().min(8, 'The password needs at least 8 characters.').max(128, 'Please make the password shorter.');
/** Addresses ending in .invalid are kept for clinic and demo logins. */
export const loginEmail = z.string().trim().toLowerCase().pipe(z.email('Please enter a valid email address.')).refine(s => !s.endsWith('.invalid'), 'Please enter a valid email address.');
export const signupForm = z.object({ email: loginEmail, password }).extend(profileForm.shape);
export const staffForm = z.object({
  name: personName, username: z.string().trim().toLowerCase().regex(/^[a-z0-9][a-z0-9._-]{2,29}$/, 'Use 3 to 30 letters, numbers, dots or dashes for the username.'), password,
  role: z.enum(['admin', 'reception', 'doctor']), regNo: z.string().trim().max(40).default('')
});
export const rxForm = z.object({
  appointmentId: uuid, diagnosis: z.string().trim().max(500), advice: z.string().trim().max(2000), followUp: z.string().trim().max(100),
  medicines: z.array(z.object({ name: clean(100, 'the medicine name'), dose: z.string().trim().max(60), when: z.string().trim().max(80), days: z.string().trim().max(30) })).max(20),
  file: z.string().max(4_100_000).nullish(), finish: z.boolean().default(false)
});
export type Rx = Pick<z.infer<typeof rxForm>, 'diagnosis' | 'advice' | 'followUp' | 'medicines'>;

/** Looks at the file itself, not its name. */
export function fileType(b: Buffer) {
  if (b.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'image/jpeg';
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (b.subarray(0, 5).toString('latin1') === '%PDF-') return 'application/pdf';
  return null;
}
