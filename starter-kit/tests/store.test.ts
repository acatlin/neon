import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { OpenDb } from '@/lib/db';
import { makeStore, parseCsv, SwimRuleError, type SwimStore } from '@/lib/store';
import { ada, ben, freshDatabase, requestId, WEDNESDAY } from './helpers';

let db: OpenDb;
let store: SwimStore;
const ADA = ada.id;
const BEN = ben.id;

beforeAll(async () => {
  db = await freshDatabase();
  store = makeStore(db, () => WEDNESDAY);
});
beforeEach(async () => {
  await db.exec('TRUNCATE swims RESTART IDENTITY');
});
afterAll(async () => {
  await db.close();
});

const log = (swimmerId: number, swimDate: string, yards: number, id = requestId()) =>
  store.logSwim({ swimmerId, swimDate, yards, rawPhrase: `${yards} yards`, requestId: id });

describe('log', () => {
  it('stores a swim and echoes the day total', async () => {
    const first = await log(ADA, '2026-12-16', 2000);
    const second = await log(ADA, '2026-12-16', 500);
    expect(first.swim).toMatchObject({ swimDate: '2026-12-16', yards: 2000, rawPhrase: '2000 yards' });
    expect(first.dayTotal).toBe(2000);
    expect(second.dayTotal).toBe(2500);
  });

  it('ignores a repeated request id', async () => {
    const first = await log(ADA, '2026-12-16', 2000, 'same-request');
    const again = await log(ADA, '2026-12-16', 2000, 'same-request');
    expect(again.duplicate).toBe(true);
    expect(again.swim.id).toBe(first.swim.id);
    expect(again.dayTotal).toBe(2000);
  });

  it('refuses a future date, another year, and a date that does not exist', async () => {
    await expect(log(ADA, '2026-12-17', 1000)).rejects.toThrow(SwimRuleError);
    await expect(log(ADA, '2025-12-16', 1000)).rejects.toThrow(/outside 2026/);
    await expect(log(ADA, '2026-02-30', 1000)).rejects.toThrow(/not a date/);
  });

  it('refuses yards that are not a whole number in range', async () => {
    await expect(log(ADA, '2026-12-16', 0)).rejects.toThrow(SwimRuleError);
    await expect(log(ADA, '2026-12-16', 1500.5)).rejects.toThrow(SwimRuleError);
    await expect(log(ADA, '2026-12-16', 200_000)).rejects.toThrow(SwimRuleError);
  });

  it('uses the swimmers time zone for today, not UTC', async () => {
    // 01:30 UTC on the 17th is still 8:30 pm on the 16th in New York.
    const evening = makeStore(db, () => new Date('2026-12-17T01:30:00Z'));
    expect(evening.today()).toBe('2026-12-16');
    await expect(
      evening.logSwim({ swimmerId: ADA, swimDate: '2026-12-17', yards: 1000, rawPhrase: 'x', requestId: requestId() }),
    ).rejects.toThrow(/in the future/);
  });
});

describe('the constraints hold even when the store is bypassed', () => {
  const insert = (values: string) =>
    db.exec(`INSERT INTO swims (swimmer_id, swim_date, yards, raw_phrase, request_id) VALUES ${values}`);

  it('rejects zero yards', async () => {
    await expect(insert("(1, '2026-12-16', 0, 'nothing', 'r1')")).rejects.toThrow(/swims_yards_check/);
  });
  it('rejects a swimmer who does not exist', async () => {
    await expect(insert("(9, '2026-12-16', 100, 'ghost', 'r2')")).rejects.toThrow(/foreign key/);
  });
  it('rejects a second row with the same request id', async () => {
    await insert("(1, '2026-12-16', 100, 'once', 'r3')");
    await expect(insert("(1, '2026-12-16', 100, 'twice', 'r3')")).rejects.toThrow(/swims_request_id_key/);
  });
  it('rejects a swimmer code that is not four digits', async () => {
    await expect(db.exec("INSERT INTO swimmers (name, code) VALUES ('Lane', '12ab')")).rejects.toThrow(
      /swimmers_code_check/,
    );
  });
});

describe('correct', () => {
  it('replaces every swim on the date with one corrected day total', async () => {
    await log(ADA, '2026-12-15', 1000);
    await log(ADA, '2026-12-15', 800);
    await log(ADA, '2026-12-14', 2000);
    const result = await store.correctDay({
      swimmerId: ADA,
      swimDate: '2026-12-15',
      yards: 1650,
      rawPhrase: 'actually 1650',
      requestId: requestId(),
    });
    expect(result.replaced).toBe(2);
    expect(await store.dayTotal(ADA, '2026-12-15')).toBe(1650);
    expect(await store.dayTotal(ADA, '2026-12-14')).toBe(2000);
  });

  it('is safe to repeat: the same request does not delete its own correction', async () => {
    await log(ADA, '2026-12-15', 1000);
    const input = { swimmerId: ADA, swimDate: '2026-12-15', yards: 1650, rawPhrase: 'fix', requestId: 'fix-1' };
    await store.correctDay(input);
    const again = await store.correctDay(input);
    expect(again.duplicate).toBe(true);
    expect(await store.dayTotal(ADA, '2026-12-15')).toBe(1650);
  });

  it('leaves the old swims alone when the correction is refused by the database', async () => {
    await log(ADA, '2026-12-15', 1000, 'taken');
    // Skip the store's own checks to prove the transaction is what protects the day.
    const attempt = db.transaction(async (tx) => {
      await tx.query("DELETE FROM swims WHERE swimmer_id = 1 AND swim_date = '2026-12-15'");
      await tx.query(
        "INSERT INTO swims (swimmer_id, swim_date, yards, raw_phrase, request_id) VALUES (1, '2026-12-15', -5, 'bad', 'new')",
      );
    });
    await expect(attempt).rejects.toThrow(/swims_yards_check/);
    expect(await store.dayTotal(ADA, '2026-12-15')).toBe(1000);
  });
});

describe('delete', () => {
  it('removes the swim logged last, whatever its date', async () => {
    await log(ADA, '2026-12-16', 2000);
    await log(ADA, '2026-12-10', 900); // backfilled later, so it is the most recent swim
    const removed = await store.deleteMostRecent(ADA);
    expect(removed).toMatchObject({ swimDate: '2026-12-10', yards: 900 });
    expect(await store.deleteMostRecent(BEN)).toBeNull();
  });

  it('removes every swim on a named date and only that swimmer', async () => {
    await log(ADA, '2026-12-15', 1000);
    await log(ADA, '2026-12-15', 500);
    await log(BEN, '2026-12-15', 3000);
    expect(await store.deleteDay(ADA, '2026-12-15')).toBe(2);
    expect(await store.dayTotal(BEN, '2026-12-15')).toBe(3000);
  });
});

describe('export and import', () => {
  it('puts back exactly what was exported, and adds nothing the second time', async () => {
    await log(ADA, '2026-12-14', 1500);
    await store.logSwim({
      swimmerId: BEN,
      swimDate: '2026-12-15',
      yards: 300,
      rawPhrase: 'easy 300, then "sprints"\nand a cool down',
      requestId: 'awkward-1',
    });
    const file = await store.exportCsv();

    await db.exec('TRUNCATE swims RESTART IDENTITY');
    expect(await store.importCsv(file)).toEqual({ read: 2, added: 2 });
    expect(await store.exportCsv()).toBe(file);
    expect(await store.importCsv(file)).toEqual({ read: 2, added: 0 });
  });

  it('fills only the gaps in a half-damaged table', async () => {
    await log(ADA, '2026-12-14', 1500);
    await log(ADA, '2026-12-15', 1700);
    const file = await store.exportCsv();
    await store.deleteDay(ADA, '2026-12-15');
    expect(await store.importCsv(file)).toEqual({ read: 2, added: 1 });
  });

  it('refuses a file that is not an export', async () => {
    await expect(store.importCsv('date,distance\n2026-12-14,1500\n')).rejects.toThrow(SwimRuleError);
  });

  it('reads a file that begins with a byte-order mark', async () => {
    await log(ADA, '2026-12-14', 1500);
    const file = await store.exportCsv();
    await db.exec('TRUNCATE swims RESTART IDENTITY');
    expect(await store.importCsv(`\uFEFF${file}`)).toEqual({ read: 1, added: 1 });
  });

  it('reads quoted fields, doubled quotes and Windows line endings', () => {
    expect(parseCsv('a,"b,1","say ""hi"""\r\n"two\nlines",,z\r\n')).toEqual([
      ['a', 'b,1', 'say "hi"'],
      ['two\nlines', '', 'z'],
    ]);
  });
});

describe('query', () => {
  beforeEach(async () => {
    await log(ADA, '2026-12-16', 2000); // Wednesday, today
    await log(ADA, '2026-12-14', 1500); // Monday, this week
    await log(ADA, '2026-12-14', 500); //  the same swim day
    await log(ADA, '2026-12-13', 1800); // Sunday, last week
    await log(ADA, '2026-12-01', 2200); // this month
    await log(ADA, '2026-11-30', 2400); // last month, a Monday
    await log(ADA, '2026-01-02', 1000); // this year
    await log(BEN, '2026-12-16', 4000); // someone else
  });

  it('builds the panel with weeks that begin on Monday', async () => {
    expect(await store.panel(ADA)).toEqual({
      today: '2026-12-16',
      dayTotal: 2000,
      weekToDate: { totalYards: 4000, totalSwims: 2 },
      monthToDate: { totalYards: 8000, totalSwims: 4 },
      yearToDate: { totalYards: 11400, totalSwims: 6 },
    });
  });

  it('returns zeros, not nothing, for a swimmer with no swims', async () => {
    await db.exec('TRUNCATE swims');
    expect(await store.panel(ADA)).toMatchObject({
      dayTotal: 0,
      yearToDate: { totalYards: 0, totalSwims: 0 },
    });
  });

  it('lists completed weeks most recent first, with empty weeks as zeros', async () => {
    const weeks = await store.weekByWeek(ADA, 4);
    expect(weeks).toEqual([
      { weekStart: '2026-12-07', totalYards: 1800, totalSwims: 1 },
      { weekStart: '2026-11-30', totalYards: 4600, totalSwims: 2 },
      { weekStart: '2026-11-23', totalYards: 0, totalSwims: 0 },
      { weekStart: '2026-11-16', totalYards: 0, totalSwims: 0 },
    ]);
  });

  it('exports every swim as CSV, quoting fields that need it', async () => {
    await store.logSwim({
      swimmerId: BEN,
      swimDate: '2026-12-02',
      yards: 300,
      rawPhrase: 'easy 300, then "sprints"',
      requestId: 'csv-1',
    });
    const lines = (await store.exportCsv()).trimEnd().split('\n');
    expect(lines[0]).toBe('swimmer,swim_date,yards,raw_phrase,logged_at,request_id');
    expect(lines).toHaveLength(10);
    expect(lines.find((line) => line.includes('csv-1'))).toMatch(
      /^Ben,2026-12-02,300,"easy 300, then ""sprints""",\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ,csv-1$/,
    );
  });
});
