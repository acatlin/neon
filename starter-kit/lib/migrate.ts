import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import type { Db } from './db';

export type MigrationReport = { applied: string[]; alreadyApplied: string[] };

// Any constant works. Two migration runs that take the same lock number wait for each other.
const MIGRATION_LOCK = 7_946_001;

/**
 * Apply every .sql file in `folder` that this database has not seen, in name
 * order. Each file runs in its own transaction together with the row that
 * records it, so a file is either fully applied and recorded, or neither.
 * Running the command twice is safe: the second run applies nothing.
 */
export async function migrate(db: Db, folder: string): Promise<MigrationReport> {
  await db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      name        text PRIMARY KEY,
      applied_at  timestamptz NOT NULL DEFAULT now()
    )`);

  const files = readdirSync(folder)
    .filter((name) => name.endsWith('.sql'))
    .sort();
  const report: MigrationReport = { applied: [], alreadyApplied: [] };

  for (const name of files) {
    const script = readFileSync(path.join(folder, name), 'utf8');
    const applied = await db.transaction(async (tx) => {
      // Two deployments can build at the same moment. The lock makes the
      // second wait, and it is released when this transaction ends.
      await tx.query('SELECT pg_advisory_xact_lock($1)', [MIGRATION_LOCK]);
      const seen = await tx.query('SELECT 1 FROM schema_migrations WHERE name = $1', [name]);
      if (seen.length > 0) return false;
      await tx.exec(script);
      await tx.query('INSERT INTO schema_migrations (name) VALUES ($1)', [name]);
      return true;
    });
    (applied ? report.applied : report.alreadyApplied).push(name);
  }
  return report;
}

/** The kit's own migrations folder, wherever the command was started from. */
export function migrationsFolder(): string {
  return path.join(process.cwd(), 'migrations');
}
