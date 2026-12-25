import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { pgliteDb } from '@/lib/db-pglite';
import { migrate } from '@/lib/migrate';
import { MIGRATIONS } from './helpers';

describe('migrate', () => {
  it('applies every file once, in name order, and records each one', async () => {
    const db = await pgliteDb();
    const files = readdirSync(MIGRATIONS).filter((name) => name.endsWith('.sql')).sort();
    const first = await migrate(db, MIGRATIONS);
    const second = await migrate(db, MIGRATIONS);
    expect(files.slice(0, 2)).toEqual(['0001_swimmers_and_swims.sql', '0002_request_id.sql']);
    expect(first.applied).toEqual(files);
    expect(first.alreadyApplied).toEqual([]);
    expect(second.applied).toEqual([]);
    expect(second.alreadyApplied).toEqual(first.applied);
    const recorded = await db.query<{ name: string }>('SELECT name FROM schema_migrations ORDER BY name');
    expect(recorded.map((row) => row.name)).toEqual(first.applied);
    await db.close();
  });

  it('fills request_id for rows that existed before the column did', async () => {
    const db = await pgliteDb();
    const only0001 = mkdtempSync(path.join(tmpdir(), 'kit-migrations-'));
    const name = '0001_swimmers_and_swims.sql';
    writeFileSync(path.join(only0001, name), readFileSync(path.join(MIGRATIONS, name)));
    await migrate(db, only0001);
    await db.exec(`
      INSERT INTO swimmers (name, code) VALUES ('Ada', '1111');
      INSERT INTO swims (swimmer_id, swim_date, yards, raw_phrase) VALUES (1, '2026-12-01', 1500, 'old row');`);

    const report = await migrate(db, MIGRATIONS);
    expect(report.applied[0]).toBe('0002_request_id.sql');
    const rows = await db.query<{ request_id: string }>('SELECT request_id FROM swims');
    expect(rows).toEqual([{ request_id: 'before-0002-1' }]);
    await db.close();
  });

  it('applies a file completely or not at all', async () => {
    const db = await pgliteDb();
    const folder = mkdtempSync(path.join(tmpdir(), 'kit-migrations-'));
    writeFileSync(path.join(folder, '0001_half.sql'), 'CREATE TABLE kept (id int); CREATE TABLE broken (id nonsense);');
    await expect(migrate(db, folder)).rejects.toThrow();
    const tables = await db.query("SELECT 1 FROM information_schema.tables WHERE table_name = 'kept'");
    const recorded = await db.query('SELECT 1 FROM schema_migrations');
    expect(tables).toEqual([]);
    expect(recorded).toEqual([]);
    await db.close();
  });
});
