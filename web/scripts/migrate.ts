// Creates or updates the tables, then adds a first clinic and its logins if there are none.
import { and, eq } from 'drizzle-orm';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { existsSync, readFileSync } from 'node:fs';
import { closeDb, clinics, db, staff } from '../src/db';
import { addLogin, STAFF_MAIL } from '../src/lib/accounts';

await migrate(db, { migrationsFolder: 'drizzle' });
const [have] = await db.select({ id: clinics.id }).from(clinics).where(eq(clinics.isDemo, false)).limit(1);
if (!have) {
  await db.insert(clinics).values({
    name: 'City Care Clinic', address: '2nd Avenue, Anna Nagar, Chennai 600040', phone: '044 0000 0000', email: 'hello@citycare.example', lat: 13.085, lng: 80.2101, // sample contact details
    hours: [{ days: [1, 2, 3, 4, 5, 6], from: '10:00', to: '13:30' }, { days: [1, 2, 3, 4, 5, 6], from: '17:00', to: '20:30' }]
  });
  console.log('Added a sample clinic. Change its details in Clinic settings.');
}
// the first logins come from "npm run logins". Once the clinic has an owner this is skipped, so it never undoes a change made on the site
const [clinic] = await db.select().from(clinics).where(eq(clinics.isDemo, false)).orderBy(clinics.createdAt).limit(1);
const [owner] = await db.select({ id: staff.id }).from(staff).where(and(eq(staff.clinicId, clinic.id), eq(staff.role, 'admin'))).limit(1);
const file = process.env.LOGINS_FILE || 'scripts/first-logins.json';
if (!owner && existsSync(file)) {
  const list = JSON.parse(readFileSync(file, 'utf8')) as { username: string; name: string; role: 'admin' | 'reception' | 'doctor'; hash: string }[];
  await db.transaction(async tx => {
    for (const l of list) await tx.insert(staff).values({ clinicId: clinic.id, userId: await addLogin(tx, { email: l.username + STAFF_MAIL, name: l.name, hash: l.hash }), name: l.name, role: l.role });
  });
  console.log(`Added ${list.length} clinic logins`);
} else if (!owner) console.log('No clinic logins yet. Run "npm run logins", then run this again.');
console.log('Database is ready');
await closeDb();
