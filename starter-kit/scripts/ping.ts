import { neon } from '@neondatabase/serverless';
import { openDb } from '@/lib/connect';
import { databaseUrl } from '@/lib/env';
import { describeTarget, PGLITE_SCHEME } from '@/lib/target';
import { loadLocalEnv, run } from './_env';

// npm run db:ping
// Measures what a query costs from where you are sitting: the first one, which
// pays for the connection (and for waking a database that scaled to zero), and
// the ones after it. On Neon it times both transports: TCP with node-postgres
// and HTTP with the Neon serverless driver.

const QUESTION = "SELECT current_database() AS database, current_setting('server_version') AS version";
const REPEATS = 5;

async function timed<T>(work: () => Promise<T>): Promise<{ value: T; ms: number }> {
  const started = performance.now();
  const value = await work();
  return { value, ms: Math.round(performance.now() - started) };
}

function report(label: string, times: number[]): void {
  const [first, ...rest] = times;
  console.log(`  ${label.padEnd(26)} first query ${String(first).padStart(5)} ms, then ${rest.join(', ')} ms`);
}

run(async () => {
  loadLocalEnv();
  const url = databaseUrl();
  console.log(`Target: ${describeTarget(url).label}`);

  const times: number[] = [];
  const first = await timed(async () => {
    const db = await openDb(url);
    return { db, rows: await db.query<{ database: string; version: string }>(QUESTION) };
  });
  times.push(first.ms);
  const { db, rows } = first.value;
  console.log(`  database ${rows[0]?.database}, PostgreSQL ${rows[0]?.version}`);
  for (let i = 1; i < REPEATS; i += 1) times.push((await timed(() => db.query(QUESTION))).ms);
  await db.close();
  report(url.startsWith(PGLITE_SCHEME) ? 'pglite, in this process' : 'node-postgres over TCP', times);

  if (!url.startsWith(PGLITE_SCHEME)) {
    const sql = neon(url);
    const httpTimes: number[] = [];
    for (let i = 0; i < REPEATS; i += 1) httpTimes.push((await timed(() => sql.query(QUESTION))).ms);
    report('Neon driver over HTTP', httpTimes);
  }
});
