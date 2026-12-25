import { openDb } from '@/lib/connect';
import { databaseUrl } from '@/lib/env';
import { describeTarget } from '@/lib/target';
import { loadLocalEnv, run } from './_env';

// npm run db:seed
// Adds the two swimmers. Safe to run again: a swimmer who exists is left alone.
// Choose your own with SEED_SWIMMERS="Name:1234,Other:5678".

run(async () => {
  loadLocalEnv();
  const url = databaseUrl();
  const pairs = (process.env.SEED_SWIMMERS || 'Ada:1111,Ben:2222').split(',').map((pair) => pair.trim().split(':'));
  console.log(`Seeding ${describeTarget(url).label}`);
  const db = await openDb(url);
  try {
    for (const [name, code] of pairs) {
      await db.query('INSERT INTO swimmers (name, code) VALUES ($1, $2) ON CONFLICT (name) DO NOTHING', [name, code]);
    }
    const swimmers = await db.query<{ id: number; name: string }>('SELECT id::int AS id, name FROM swimmers ORDER BY id');
    for (const swimmer of swimmers) console.log(`  swimmer ${swimmer.id}  ${swimmer.name}`);
  } finally {
    await db.close();
  }
});
