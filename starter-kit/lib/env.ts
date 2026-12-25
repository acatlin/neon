// The one place the kit reads its environment.
//
// Read at request time, never at module scope, so that `next build` and the
// tests need neither a database nor a Claude key. No variable may carry the
// NEXT_PUBLIC_ prefix: that would inline it into the browser bundle.

import { describeTarget } from './target';

export class MissingEnvError extends Error {
  constructor(readonly variable: string) {
    super(
      `${variable} is not set. Run \`vercel env pull .env.local\`, or copy .env.example to .env.local and fill it in.`,
    );
    this.name = 'MissingEnvError';
  }
}

type Source = Record<string, string | undefined>;

export function required(variable: string, source: Source = process.env): string {
  const value = source[variable];
  if (!value) throw new MissingEnvError(variable);
  return value;
}

/** The pooled connection string: what the running app uses. */
export function databaseUrl(source: Source = process.env): string {
  return required('DATABASE_URL', source);
}

/**
 * The direct connection string: what migrations use. Vercel's Neon
 * integration sets DATABASE_URL_UNPOOLED; a local PGlite database has only
 * one URL, so fall back to it.
 *
 * The two variables are two doors into one database. If they name different
 * databases, a command aimed at a branch with DATABASE_URL alone would migrate
 * whatever DATABASE_URL_UNPOOLED still names, which is usually production. So
 * this refuses before anything is opened.
 */
export function migrationUrl(source: Source = process.env): string {
  const direct = source.DATABASE_URL_UNPOOLED;
  if (!direct) return required('DATABASE_URL', source);
  const pooled = source.DATABASE_URL;
  if (pooled) {
    const app = describeTarget(pooled).endpoint;
    const migrations = describeTarget(direct).endpoint;
    if (app !== migrations) throw new SplitDatabaseError(app, migrations);
  }
  return direct;
}

export class SplitDatabaseError extends Error {
  constructor(app: string, migrations: string) {
    super(
      `DATABASE_URL names ${app} and DATABASE_URL_UNPOOLED names ${migrations}. Migrations use the second, so nothing was run. Set both to the database you mean.`,
    );
    this.name = 'SplitDatabaseError';
  }
}

/** Which model answers. `scripted` is the keyless stand-in used in class and in tests. */
export function modelName(source: Source = process.env): string {
  return source.SWIMBOT_MODEL || 'claude-opus-5-6';
}

/** Where the code is running: production, preview, development, or local. */
export function environmentName(source: Source = process.env): string {
  return source.VERCEL_ENV || 'local';
}
