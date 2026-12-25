// The seam. Everything above this file speaks SQL to a `Db` and never learns
// which database is underneath: Neon over a pooled TCP connection in
// production, or PGlite (real Postgres compiled to WebAssembly) on your own
// machine and in the tests. Moving the swim store is a change to this file's
// neighbours, db-postgres.ts and db-pglite.ts, and to nothing else.

export type Row = Record<string, unknown>;

export interface Db {
  /** One statement. Values travel separately from the SQL text, as $1, $2, ... */
  query<T extends Row = Row>(text: string, params?: readonly unknown[]): Promise<T[]>;
  /** A script of several statements and no parameters. Migrations only. */
  exec(script: string): Promise<void>;
  /** Everything inside `work` commits together, or none of it does. */
  transaction<T>(work: (tx: Db) => Promise<T>): Promise<T>;
}

export interface OpenDb extends Db {
  readonly kind: 'postgres' | 'pglite';
  close(): Promise<void>;
}
