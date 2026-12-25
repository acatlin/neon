import { attachDatabasePool } from '@vercel/functions';
import { Pool } from 'pg';
import type { OpenDb } from './db';
import { postgresDb } from './db-postgres';
import { databaseUrl } from './env';
import { PGLITE_SCHEME } from './target';

/**
 * Open the database a URL names. The choice is always explicit: there is no
 * silent fallback, because an app that quietly writes to a private local
 * database in production looks healthy while it loses every swim.
 */
export async function openDb(url: string): Promise<OpenDb> {
  if (url.startsWith(PGLITE_SCHEME)) {
    if (process.env.VERCEL) {
      throw new Error(
        'DATABASE_URL names a pglite: database, which exists only on your own machine. On Vercel it must be the Neon connection string.',
      );
    }
    const { pgliteDb } = await import('./db-pglite');
    return pgliteDb(url.slice(PGLITE_SCHEME.length) || undefined);
  }

  const pool = new Pool({
    connectionString: withVerifiedTls(url),
    // One function instance serves many requests at once on Fluid compute, so a
    // few connections go a long way. Every instance opens its own pool.
    max: 5,
    // Give idle connections back quickly. Vercel suggests "a shorter idle timeout,
    // such as five seconds", and an instance that is frozen should hold none.
    idleTimeoutMillis: 5_000,
    // Long enough to cover a database that is waking from scale to zero.
    connectionTimeoutMillis: 10_000,
  });
  // A connection that is sitting idle can be closed from the far end, for
  // example when the database scales to zero. The pool reports that as an
  // 'error' event, and an event nobody listens to stops the whole process.
  pool.on('error', (error) => console.error('[db] an idle connection was dropped:', error.message));
  // Lets Vercel close idle connections before it suspends the instance.
  attachDatabasePool(pool);
  return postgresDb(pool);
}

/**
 * Neon's connection strings say sslmode=require. node-postgres 8 already
 * treats that as verify-full (encrypt, and check the server's certificate and
 * name), but prints a long warning because version 9 will not. Asking for
 * verify-full by name keeps the strict behaviour and ends the warning. It is
 * done here, in code, because on Vercel the integration owns the variable.
 */
export function withVerifiedTls(url: string): string {
  return url.replace(/([?&]sslmode=)(?:prefer|require|verify-ca)\b/, '$1verify-full');
}

// The handle lives on globalThis, not in a module variable. In development
// Next.js re-runs this module every time you save a file, and a module
// variable would start empty each time: one more pool, never closed, per save.
const holder = globalThis as typeof globalThis & { swimDb?: Promise<OpenDb> };

/**
 * The app's one database handle. It is created on the first request, not when
 * the module loads, so `next build` never needs DATABASE_URL; after that every
 * request on this instance reuses it.
 */
export function getDb(): Promise<OpenDb> {
  holder.swimDb ??= openDb(databaseUrl()).catch((error: unknown) => {
    holder.swimDb = undefined; // let the next request try again
    throw error;
  });
  return holder.swimDb;
}
