import { sql } from 'drizzle-orm';
import {
  bigint, boolean, customType, date, doublePrecision, index, integer, jsonb, pgTable, text, timestamp, unique, uniqueIndex, uuid
} from 'drizzle-orm/pg-core';

const bytea = customType<{ data: Buffer }>({ dataType: () => 'bytea' });
const at = (name: string) => timestamp(name, { withTimezone: true });
const id = () => uuid('id').primaryKey().defaultRandom();

/* ---------- login tables (managed by Better Auth) ---------- */
export const user = pgTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('email_verified').notNull().default(false),
  image: text('image'),
  createdAt: at('created_at').notNull().defaultNow(),
  updatedAt: at('updated_at').notNull().defaultNow()
});
export const session = pgTable('session', {
  id: text('id').primaryKey(),
  token: text('token').notNull().unique(),
  expiresAt: at('expires_at').notNull(),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  createdAt: at('created_at').notNull().defaultNow(),
  updatedAt: at('updated_at').notNull().defaultNow()
}, t => [index('session_user').on(t.userId)]);
export const account = pgTable('account', {
  id: text('id').primaryKey(),
  accountId: text('account_id').notNull(),
  providerId: text('provider_id').notNull(),
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  accessToken: text('access_token'),
  refreshToken: text('refresh_token'),
  idToken: text('id_token'),
  accessTokenExpiresAt: at('access_token_expires_at'),
  refreshTokenExpiresAt: at('refresh_token_expires_at'),
  scope: text('scope'),
  password: text('password'),
  createdAt: at('created_at').notNull().defaultNow(),
  updatedAt: at('updated_at').notNull().defaultNow()
});
export const verification = pgTable('verification', {
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: at('expires_at').notNull(),
  createdAt: at('created_at').notNull().defaultNow(),
  updatedAt: at('updated_at').notNull().defaultNow()
}, t => [index('verification_identifier').on(t.identifier)]);
export const rateLimit = pgTable('rate_limit', {
  id: text('id').primaryKey(),
  key: text('key').notNull().unique(),
  count: integer('count').notNull(),
  lastRequest: bigint('last_request', { mode: 'number' }).notNull()
});

/* ---------- clinic ---------- */
export type Hours = { days: number[]; from: string; to: string };

export const clinics = pgTable('clinics', {
  id: id(),
  name: text('name').notNull(),
  address: text('address').notNull().default(''),
  phone: text('phone').notNull().default(''),
  email: text('email').notNull().default(''),
  lat: doublePrecision('lat').notNull(),
  lng: doublePrecision('lng').notNull(),
  hours: jsonb('hours').$type<Hours[]>().notNull(),
  avgMinutes: integer('avg_minutes').notNull().default(8),
  alertAhead: integer('alert_ahead').notNull().default(4),
  bufferMinutes: integer('buffer_minutes').notNull().default(15),
  maxTokens: integer('max_tokens').notNull().default(60),
  isDemo: boolean('is_demo').notNull().default(false),
  createdAt: at('created_at').notNull().defaultNow()
});

export type Role = 'admin' | 'reception' | 'doctor';
export const staff = pgTable('staff', {
  id: id(),
  clinicId: uuid('clinic_id').notNull().references(() => clinics.id, { onDelete: 'cascade' }),
  email: text('email').notNull().unique(),
  name: text('name').notNull(),
  role: text('role').$type<Role>().notNull(),
  regNo: text('reg_no').notNull().default(''),
  active: boolean('active').notNull().default(true),
  pending: boolean('pending').notNull().default(false), // asked to join, waiting for the owner
  createdAt: at('created_at').notNull().defaultNow()
});

/* ---------- patients ---------- */
export const profiles = pgTable('profiles', {
  userId: text('user_id').primaryKey().references(() => user.id, { onDelete: 'cascade' }),
  clinicId: uuid('clinic_id').notNull().references(() => clinics.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  mobile: text('mobile').notNull(),
  locationEnc: bytea('location_enc').notNull(),
  travelMinutes: integer('travel_minutes').notNull(),
  consentAt: at('consent_at').notNull(),
  createdAt: at('created_at').notNull().defaultNow()
}, t => [unique('one_account_per_mobile').on(t.clinicId, t.mobile)]);

export const patients = pgTable('patients', {
  id: id(),
  clinicId: uuid('clinic_id').notNull().references(() => clinics.id, { onDelete: 'cascade' }),
  userId: text('user_id').references(() => user.id, { onDelete: 'cascade' }), // empty for walk-ins
  name: text('name').notNull(),
  nameKey: text('name_key').notNull(),
  birthYear: integer('birth_year').notNull(),
  relation: text('relation').notNull().default('self'),
  archived: boolean('archived').notNull().default(false),
  createdAt: at('created_at').notNull().defaultNow()
}, t => [unique('one_person_per_account').on(t.userId, t.nameKey, t.birthYear), index('patients_user').on(t.userId)]);

/* ---------- queue ---------- */
export const daySessions = pgTable('day_sessions', {
  id: id(),
  clinicId: uuid('clinic_id').notNull().references(() => clinics.id, { onDelete: 'cascade' }),
  day: date('day', { mode: 'string' }).notNull(),
  fromMin: integer('from_min').notNull(),
  toMin: integer('to_min').notNull(),
  lastToken: integer('last_token').notNull().default(0),
  delayMinutes: integer('delay_minutes').notNull().default(0),
  lastTick: at('last_tick').notNull().default(sql`'epoch'`)
}, t => [unique('one_session').on(t.clinicId, t.day, t.fromMin)]);

export type Status = 'booked' | 'arrived' | 'with_doctor' | 'done' | 'cancelled' | 'no_show';
export const appointments = pgTable('appointments', {
  id: id(),
  clinicId: uuid('clinic_id').notNull().references(() => clinics.id, { onDelete: 'cascade' }),
  sessionId: uuid('session_id').notNull().references(() => daySessions.id, { onDelete: 'cascade' }),
  patientId: uuid('patient_id').notNull().references(() => patients.id, { onDelete: 'cascade' }),
  token: integer('token').notNull(),
  reasonEnc: bytea('reason_enc').notNull(),
  status: text('status').$type<Status>().notNull().default('booked'),
  createdAt: at('created_at').notNull().defaultNow(),
  hereAt: at('here_at'), // the patient says they are here; arrivedAt is when the clinic confirmed it
  arrivedAt: at('arrived_at'),
  startedAt: at('started_at'),
  endedAt: at('ended_at')
}, t => [
  unique('one_token_per_session').on(t.sessionId, t.token),
  uniqueIndex('one_active_booking').on(t.sessionId, t.patientId).where(sql`status in ('booked','arrived','with_doctor')`),
  uniqueIndex('one_with_doctor').on(t.sessionId).where(sql`status = 'with_doctor'`),
  index('appointments_patient').on(t.patientId)
]);

export const prescriptions = pgTable('prescriptions', {
  id: id(),
  clinicId: uuid('clinic_id').notNull().references(() => clinics.id, { onDelete: 'cascade' }),
  appointmentId: uuid('appointment_id').notNull().unique().references(() => appointments.id, { onDelete: 'cascade' }),
  doctorName: text('doctor_name').notNull(),
  doctorRegNo: text('doctor_reg_no').notNull().default(''),
  contentEnc: bytea('content_enc').notNull(),
  fileEnc: bytea('file_enc'),
  fileType: text('file_type'),
  createdAt: at('created_at').notNull().defaultNow(),
  updatedAt: at('updated_at').notNull().defaultNow()
});

/* ---------- alerts ---------- */
export type AlertKind = 'booked' | 'leave_now' | 'next' | 'your_turn' | 'delay' | 'prescription';
export const notifications = pgTable('notifications', {
  id: id(),
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  appointmentId: uuid('appointment_id').notNull().references(() => appointments.id, { onDelete: 'cascade' }),
  kind: text('kind').$type<AlertKind>().notNull(),
  data: jsonb('data').$type<{ token: number; name: string; minutes?: number; ahead?: number }>().notNull(),
  createdAt: at('created_at').notNull().defaultNow(),
  readAt: at('read_at')
}, t => [unique('one_alert_of_each_kind').on(t.appointmentId, t.kind), index('notifications_user').on(t.userId, t.createdAt)]);

export const pushSubscriptions = pgTable('push_subscriptions', {
  id: id(),
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  endpoint: text('endpoint').notNull().unique(),
  p256dh: text('p256dh').notNull(),
  auth: text('auth').notNull(),
  lang: text('lang').notNull().default('en'),
  createdAt: at('created_at').notNull().defaultNow()
}, t => [index('push_user').on(t.userId)]);

/* ---------- who did what ---------- */
export const auditLog = pgTable('audit_log', {
  id: id(),
  clinicId: uuid('clinic_id').notNull().references(() => clinics.id, { onDelete: 'cascade' }),
  actor: text('actor').notNull(),
  action: text('action').notNull(),
  target: text('target').notNull().default(''),
  at: at('at').notNull().defaultNow()
}, t => [index('audit_clinic').on(t.clinicId, t.at)]);

export const limits = pgTable('limits', {
  key: text('key').primaryKey(),
  count: integer('count').notNull(),
  resetAt: at('reset_at').notNull()
});
