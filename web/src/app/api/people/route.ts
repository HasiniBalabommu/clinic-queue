import { and, eq } from 'drizzle-orm';
import { db, patients } from '@/db';
import { api } from '@/lib/api';
import { AppError } from '@/lib/errors';
import { birthYear, person } from '@/lib/forms';
import { myPeople } from '@/lib/patient';
import { nameKey } from '@/lib/queue';

export const POST = api({ who: 'patient', body: person }, async ({ me, profile, body: b }) => {
  if ((await myPeople(me.id)).length >= 8) throw new AppError(409, 'too_many_people', 'You can add up to 8 people.', 'आप 8 लोग तक जोड़ सकते हैं।');
  if (b.relation === 'self') throw new AppError(400, 'self', 'Change your own details on the Account page.', 'अपनी जानकारी खाता पेज पर बदलें।');
  const key = { nameKey: nameKey(b.name), birthYear: birthYear(b.age) };
  const [p] = await db.insert(patients).values({ clinicId: profile.clinicId, userId: me.id, name: b.name, relation: b.relation, ...key }).onConflictDoNothing().returning({ id: patients.id });
  if (p) return p;
  // someone removed earlier is brought back with their history; anyone else is a duplicate
  const [back] = await db.update(patients).set({ archived: false, relation: b.relation })
    .where(and(eq(patients.userId, me.id), eq(patients.nameKey, key.nameKey), eq(patients.birthYear, key.birthYear), eq(patients.archived, true))).returning({ id: patients.id });
  if (!back) throw new AppError(409, 'person_exists', 'This person is already in your family list.', 'यह व्यक्ति आपकी सूची में पहले से है।');
  return back;
});
