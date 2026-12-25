import { openDb } from '@/lib/connect';
import { databaseUrl, migrationUrl } from '@/lib/env';
import { describeTarget } from '@/lib/target';
import { loadLocalEnv, run } from './_env';

// One SQL statement from the terminal, for looking around without psql:
//
//   npm run sql -- "SELECT * FROM swims ORDER BY id"
//   npm run sql -- --direct "SHOW max_connections"     use the direct connection
//
// It is a teaching tool. It runs whatever you type, on whichever database
// DATABASE_URL names, so read the first line it prints before you trust it.

run(async () => {
  loadLocalEnv();
  const args = process.argv.slice(2);
  const direct = args[0] === '--direct';
  const statement = args[direct ? 1 : 0];
  if (!statement) throw new Error('Usage: npm run sql -- [--direct] "<one SQL statement>"');

  const url = direct ? migrationUrl() : databaseUrl();
  console.log(`-- ${describeTarget(url).label}`);
  const db = await openDb(url);
  try {
    const rows = await db.query(statement);
    if (rows.length > 0) console.table(rows);
    // A statement with no RETURNING clause hands back no rows even when it changed many.
    console.log(rows.length === 0 ? '(no rows returned)' : `(${rows.length} ${rows.length === 1 ? 'row' : 'rows'})`);
  } catch (error) {
    // Postgres labels every error with a five-character code: 23514 is a
    // failed CHECK, 23505 a broken UNIQUE, 23503 a missing foreign key.
    const code = (error as { code?: string }).code;
    console.log(`ERROR${code ? ` ${code}` : ''}: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  } finally {
    await db.close();
  }
});
