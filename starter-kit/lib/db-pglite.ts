import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { PGlite, Transaction } from '@electric-sql/pglite';
import type { Db, OpenDb, Row } from './db';

/**
 * Open PGlite: real Postgres running inside this Node.js process. With no
 * folder it lives in memory and vanishes on exit (tests). With a folder it
 * keeps its data there between commands (local practice with no account).
 */
export async function pgliteDb(folder?: string): Promise<OpenDb> {
  const { PGlite } = await import('@electric-sql/pglite');
  let unlock = () => {};
  if (folder) unlock = lockFolder(folder);
  const pg = folder ? new PGlite(folder) : new PGlite();
  await pg.waitReady;
  const db = over(pg, (work) =>
    pg.transaction(async (handle) => {
      const tx: Db = over(handle, (inner) => inner(tx));
      return work(tx);
    }),
  );
  return {
    ...db,
    kind: 'pglite',
    async close() {
      await pg.close();
      unlock();
    },
  };
}

/**
 * A PGlite folder belongs to one process at a time. Nothing in PGlite enforces
 * that: two processes each keep their own copy in memory, lose each other's
 * writes, and then damage the folder. So the kit enforces it, with a lock file
 * that holds the owner's process id. Neon has no such limit: it is a server.
 */
export function lockFolder(folder: string): () => void {
  const lock = `${path.resolve(folder)}.lock`;
  // PGlite makes the data folder itself, but not the folders above it.
  mkdirSync(path.dirname(lock), { recursive: true });
  try {
    writeFileSync(lock, String(process.pid), { flag: 'wx' }); // fails if the file exists
  } catch {
    const owner = Number(readFileSync(lock, 'utf8'));
    if (isRunning(owner)) {
      throw new Error(
        `The local database ${folder} is already open in process ${owner}. ` +
          'PGlite allows one process at a time: stop `npm run dev` or wait for the other command, then try again. ' +
          `If nothing else is running, delete ${lock}.`,
      );
    }
    writeFileSync(lock, String(process.pid)); // left behind by a process that has gone
  }
  const release = () => rmSync(lock, { force: true });
  process.once('exit', release);
  return () => {
    process.off('exit', release);
    release();
  };
}

function isRunning(pid: number): boolean {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0); // signal 0 sends nothing: it only asks whether the process exists
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === 'EPERM';
  }
}

function over(target: PGlite | Transaction, transaction: Db['transaction']): Db {
  return {
    async query<T extends Row = Row>(text: string, params: readonly unknown[] = []) {
      const result = await target.query<T>(text, [...params]);
      return result.rows as T[];
    },
    async exec(script) {
      await target.exec(script);
    },
    transaction,
  };
}
