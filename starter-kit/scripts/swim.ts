import { randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { openDb } from '@/lib/connect';
import { databaseUrl } from '@/lib/env';
import { makeStore, parseCsv } from '@/lib/store';
import { loadLocalEnv, run } from './_env';

// The four verbs from the terminal, with no model in the way:
//
//   npm run swim -- log ada 2000              log 2,000 yards today
//   npm run swim -- log ada 1500 2026-12-14   backfill a date
//   npm run swim -- correct ada 2026-12-14 1650
//   npm run swim -- delete ada last           the most recent swim
//   npm run swim -- delete ada 2026-12-14     every swim on that date
//   npm run swim -- panel ada
//   npm run swim -- weeks ada
//   npm run swim -- export swims.csv          every swim, as a file you keep
//   npm run swim -- import swims.csv          put back whatever is missing

const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? '' : 's'}`;

const USAGE = 'Usage: npm run swim -- <log|correct|delete|panel|weeks|export|import> [swimmer|file] [...]';

run(async () => {
  loadLocalEnv();
  const [verb, name, first, second] = process.argv.slice(2);
  const db = await openDb(databaseUrl());
  try {
    const store = makeStore(db);
    if (verb === 'export') {
      const csv = await store.exportCsv();
      if (!name) {
        // With no file name the CSV goes to standard output, for a pipe. Do
        // not redirect `npm run` into a file: npm writes its banner there too.
        process.stdout.write(csv);
        return;
      }
      writeFileSync(name, csv, 'utf8');
      console.log(`Wrote ${plural(parseCsv(csv).length - 1, 'swim')} to ${name}.`);
      return;
    }
    if (verb === 'import') {
      if (!name) throw new Error(USAGE);
      const result = await store.importCsv(readFileSync(name, 'utf8'));
      const kept = result.read - result.added;
      console.log(`Read ${plural(result.read, 'swim')} from ${name}. Added ${result.added}; ${kept} already there.`);
      return;
    }
    const swimmers = await db.query<{ id: number; name: string }>(
      'SELECT id::int AS id, name FROM swimmers WHERE lower(name) = lower($1)',
      [name ?? ''],
    );
    const swimmer = swimmers[0];
    if (!verb || !swimmer) throw new Error(swimmer ? USAGE : `No swimmer called "${name ?? ''}". ${USAGE}`);
    const requestId = `cli-${randomUUID()}`;

    switch (verb) {
      case 'log': {
        const swimDate = second ?? store.today();
        const yards = Number(first);
        const result = await store.logSwim({ swimmerId: swimmer.id, swimDate, yards, rawPhrase: `${first} yards`, requestId });
        console.log(`Logged swim ${result.swim.id}: ${result.swim.yards} yards on ${result.swim.swimDate}. Day total ${result.dayTotal}.`);
        break;
      }
      case 'correct': {
        const yards = Number(second);
        const result = await store.correctDay({ swimmerId: swimmer.id, swimDate: first ?? '', yards, rawPhrase: `${second} yards`, requestId });
        console.log(`${result.swim.swimDate} now stands at ${result.swim.yards} yards, replacing ${plural(result.replaced, 'earlier swim')}.`);
        break;
      }
      case 'delete': {
        if (first === 'last') {
          const removed = await store.deleteMostRecent(swimmer.id);
          console.log(removed ? `Deleted swim ${removed.id}: ${removed.yards} yards on ${removed.swimDate}.` : 'Nothing to delete.');
        } else {
          console.log(`Deleted ${plural(await store.deleteDay(swimmer.id, first ?? ''), 'swim')} on ${first}.`);
        }
        break;
      }
      case 'panel': {
        const panel = await store.panel(swimmer.id);
        console.log(`${swimmer.name} on ${panel.today}`);
        console.log(`  day total      ${String(panel.dayTotal).padStart(6)} yards`);
        for (const [label, totals] of [
          ['week to date', panel.weekToDate],
          ['month to date', panel.monthToDate],
          ['year to date', panel.yearToDate],
        ] as const) {
          console.log(`  ${label.padEnd(14)} ${String(totals.totalYards).padStart(6)} yards over ${plural(totals.totalSwims, 'swim day')}`);
        }
        break;
      }
      case 'weeks': {
        for (const week of await store.weekByWeek(swimmer.id)) {
          console.log(`  week of ${week.weekStart}  ${String(week.totalYards).padStart(6)} yards  ${plural(week.totalSwims, 'swim day')}`);
        }
        break;
      }
      default:
        throw new Error(USAGE);
    }
  } finally {
    await db.close();
  }
});
