import { openDb } from '@/lib/connect';
import { migrationUrl } from '@/lib/env';
import { migrate, migrationsFolder } from '@/lib/migrate';
import { describeTarget } from '@/lib/target';
import { loadLocalEnv, run } from './_env';

// npm run db:migrate
// Applies the .sql files in migrations/ that this database has not seen yet.
// It also runs before every Vercel build (see "buildCommand" in vercel.json).

run(async () => {
  loadLocalEnv();
  const url = migrationUrl();
  console.log(`Migrating ${describeTarget(url).label}`);
  const db = await openDb(url);
  try {
    const report = await migrate(db, migrationsFolder());
    for (const name of report.alreadyApplied) console.log(`  in place  ${name}`);
    for (const name of report.applied) console.log(`  applied   ${name}`);
    console.log(`Done: ${report.applied.length} applied, ${report.alreadyApplied.length} already in place.`);
  } finally {
    await db.close();
  }
});
