import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { databaseOptions } from '../src/db.js';
import { catalog, profiles } from './demo-data.js';

const db = new PrismaClient(databaseOptions());

async function provisionSubjects() {
  const subjects = new Map<string, string>();
  if (process.env.AUTH_MODE === 'demo') return subjects;

  const { AUTH_MODE, SUPABASE_URL, SUPABASE_SERVER_KEY, DEMO_ACCOUNT_PASSWORD } = process.env;
  if (AUTH_MODE !== 'supabase' || !SUPABASE_URL || !SUPABASE_SERVER_KEY || !DEMO_ACCOUNT_PASSWORD || DEMO_ACCOUNT_PASSWORD.length < 12) {
    throw new Error('Hosted seed requires SUPABASE_URL, SUPABASE_SERVER_KEY and a DEMO_ACCOUNT_PASSWORD of at least 12 characters.');
  }
  const { auth } = createClient(SUPABASE_URL, SUPABASE_SERVER_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const emails = new Set(profiles.map(profile => profile.email));
  for (let page = 1; ; page++) {
    const { data, error } = await auth.admin.listUsers({ page, perPage: 100 });
    if (error) throw error;
    for (const user of data.users) {
      if (user.email && emails.has(user.email)) subjects.set(user.email, user.id);
    }
    if (!data.nextPage || subjects.size === emails.size) break;
  }
  for (const profile of profiles) {
    if (subjects.has(profile.email)) continue;
    const { data, error } = await auth.admin.createUser({
      email: profile.email,
      password: DEMO_ACCOUNT_PASSWORD,
      email_confirm: true,
    });
    if (error) throw error;
    subjects.set(profile.email, data.user.id);
  }
  return subjects;
}

async function seed() {
  const subjects = await provisionSubjects();
  await db.$transaction(async tx => {
    for (const profile of profiles) {
      const authSubject = subjects.get(profile.email) ?? null;
      await tx.userProfile.upsert({
        where: { id: profile.id },
        create: { ...profile, authSubject },
        update: { ...profile, authSubject },
      });
    }

    for (const { items, ...restaurant } of catalog) {
      await tx.restaurant.upsert({
        where: { id: restaurant.id }, create: restaurant, update: restaurant,
      });
      for (const [index, [name, description, price]] of items.entries()) {
        const id = `${restaurant.id}-${index + 1}`;
        const item = { id, restaurantId: restaurant.id, name, description, price };
        await tx.menuItem.upsert({ where: { id }, create: item, update: item });
      }
    }
    await tx.paymentMethod.createMany({
      data: [
        { id: 'demo-in', country: 'IN', label: 'India team wallet', last4: '4242' },
        { id: 'demo-us', country: 'US', label: 'US team wallet', last4: '8080' },
      ],
      skipDuplicates: true,
    });
  }, { timeout: 30_000 });
  console.log('Seeded six profiles and six restaurant menus.');
}

seed().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
}).finally(() => db.$disconnect());
