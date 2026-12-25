import path from 'node:path';
import { pgliteDb } from '@/lib/db-pglite';
import type { OpenDb } from '@/lib/db';
import { migrate } from '@/lib/migrate';
import { makeStore, type Swimmer } from '@/lib/store';

export const MIGRATIONS = path.join(__dirname, '..', 'migrations');

/** Wednesday 16 December 2026, 9 am in New York (14:00 UTC). */
export const WEDNESDAY = new Date('2026-12-16T14:00:00Z');

/** The two swimmers that freshDatabase() seeds, as the store would return them. */
export const ada: Swimmer = { id: 1, name: 'Ada' };
export const ben: Swimmer = { id: 2, name: 'Ben' };

/** A fresh in-memory Postgres with the schema applied and two swimmers. */
export async function freshDatabase(): Promise<OpenDb> {
  const db = await pgliteDb();
  await migrate(db, MIGRATIONS);
  await db.query("INSERT INTO swimmers (name, code) VALUES ('Ada', '1111'), ('Ben', '2222')");
  return db;
}

export async function freshStore(now: Date = WEDNESDAY) {
  const db = await freshDatabase();
  return { db, store: makeStore(db, () => now) };
}

let counter = 0;

/** A new request id for each call, as a browser would make one per message. */
export function requestId(): string {
  counter += 1;
  return `test-${counter}`;
}
