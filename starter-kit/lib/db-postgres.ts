import type { Pool, PoolClient } from 'pg';
import type { Db, OpenDb, Row } from './db';

/** Wrap a node-postgres pool (the driver Neon recommends on Vercel's Fluid compute). */
export function postgresDb(pool: Pool): OpenDb {
  const db = over(pool, async (work) => {
    // A transaction must stay on one connection, so check one out of the pool.
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const tx: Db = over(client, (inner) => inner(tx));
      const result = await work(tx);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw error;
    } finally {
      // Always hand the connection back, even when the work failed.
      client.release();
    }
  });
  return { ...db, kind: 'postgres', close: () => pool.end() };
}

function over(target: Pool | PoolClient, transaction: Db['transaction']): Db {
  return {
    async query<T extends Row = Row>(text: string, params: readonly unknown[] = []) {
      const result = await target.query(text, [...params]);
      return result.rows as T[];
    },
    async exec(script) {
      await target.query(script);
    },
    transaction,
  };
}
