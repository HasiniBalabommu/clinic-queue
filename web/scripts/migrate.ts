// Creates or updates the tables, then adds a first clinic if there is none.
import { eq } from 'drizzle-orm';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { closeDb, clinics, db } from '../src/db';

await migrate(db, { migrationsFolder: 'drizzle' });
const [have] = await db.select({ id: clinics.id }).from(clinics).where(eq(clinics.isDemo, false)).limit(1);
if (!have) {
  await db.insert(clinics).values({
    name: 'City Care Clinic', address: '2nd Avenue, Anna Nagar, Chennai 600040', phone: '044 0000 0000', email: 'hello@citycare.example', lat: 13.085, lng: 80.2101, // sample contact details
    hours: [{ days: [1, 2, 3, 4, 5, 6], from: '10:00', to: '13:30' }, { days: [1, 2, 3, 4, 5, 6], from: '17:00', to: '20:30' }]
  });
  console.log('Added a sample clinic. Change its details in Clinic settings.');
}
console.log('Database is ready');
await closeDb();
