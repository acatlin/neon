import { connection } from 'next/server';
import { getDb } from '@/lib/connect';
import { databaseUrl, environmentName } from '@/lib/env';
import { failure } from '@/lib/http';
import { describeTarget } from '@/lib/target';

// GET /api/health
// Which database is this deployment talking to, is it migrated, and how long
// did one query take? Open it on production and on a preview to see that the
// two answers name different endpoints.

export async function GET() {
  // The answer changes on every call, so it must never be prerendered at build time.
  await connection();
  try {
    const target = describeTarget(databaseUrl());
    const started = performance.now();
    const db = await getDb();
    const rows = await db.query<{ database: string; version: string; migrated: boolean }>(
      `SELECT current_database() AS database,
              current_setting('server_version') AS version,
              to_regclass('public.schema_migrations') IS NOT NULL AS migrated`,
    );
    const ms = Math.round(performance.now() - started);
    const migrations = rows[0]?.migrated
      ? await db.query<{ name: string }>('SELECT name FROM schema_migrations ORDER BY name')
      : [];
    return Response.json({
      ok: true,
      environment: environmentName(),
      endpoint: target.endpoint,
      pooled: target.pooled,
      database: rows[0]?.database,
      postgres: rows[0]?.version,
      migrations: migrations.map((row) => row.name),
      queryMs: ms,
    });
  } catch (error) {
    return failure(error, 'health');
  }
}
