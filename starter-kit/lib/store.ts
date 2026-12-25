import { isIsoDate, SWIM_ZONE, systemClock, todayIn, type Clock } from './dates';
import type { Db } from './db';

// The swim store: the four verbs of the domain (log, correct, delete, query)
// written as SQL. It knows nothing about Claude, HTTP or Neon.

export type Swimmer = { id: number; name: string };

export type Swim = {
  id: number;
  swimDate: string; // YYYY-MM-DD
  yards: number;
  rawPhrase: string;
  loggedAt: string; // ISO 8601, UTC
};

/** Total swims counts swim days, not rows: two swims on one day are one swim day. */
export type Totals = { totalYards: number; totalSwims: number };

export type Panel = {
  today: string;
  dayTotal: number;
  weekToDate: Totals;
  monthToDate: Totals;
  yearToDate: Totals;
};

export type WeekRow = Totals & { weekStart: string };

export type NewSwim = {
  swimmerId: number;
  swimDate: string;
  yards: number;
  rawPhrase: string;
  /** Chosen by the caller, the same for every retry of the same request. */
  requestId: string;
};

/** A request the store refuses, with a sentence fit to show the swimmer. */
export class SwimRuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SwimRuleError';
  }
}

// Every query returns the same plain shapes from every driver: dates and
// timestamps as text, counts and ids as 4-byte integers. Left alone,
// node-postgres returns a date as a JavaScript Date and a bigint as a string.
const SWIM_COLUMNS = `
  id::int AS id,
  swim_date::text AS "swimDate",
  yards,
  raw_phrase AS "rawPhrase",
  to_char(logged_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS "loggedAt"`;

const CSV_HEADER = 'swimmer,swim_date,yards,raw_phrase,logged_at,request_id';

export type SwimStore = ReturnType<typeof makeStore>;

export function makeStore(db: Db, clock: Clock = systemClock) {
  const today = () => todayIn(SWIM_ZONE, clock());

  function checkSwimDate(swimDate: string): void {
    if (!isIsoDate(swimDate)) throw new SwimRuleError(`"${swimDate}" is not a date like 2026-12-24.`);
    const now = today();
    if (swimDate > now) throw new SwimRuleError(`${swimDate} is in the future. Today is ${now}.`);
    if (swimDate.slice(0, 4) !== now.slice(0, 4)) {
      throw new SwimRuleError(`${swimDate} is outside ${now.slice(0, 4)}. Only this year's swims can be changed.`);
    }
  }

  function checkYards(yards: number): void {
    if (!Number.isInteger(yards) || yards < 1 || yards > 30_000) {
      throw new SwimRuleError(`${yards} yards is not a whole number between 1 and 30,000.`);
    }
  }

  async function dayTotal(swimmerId: number, swimDate: string, on: Db = db): Promise<number> {
    const rows = await on.query<{ total: number }>(
      `SELECT coalesce(sum(yards), 0)::int AS total
         FROM swims
        WHERE swimmer_id = $1 AND swim_date = $2::date`,
      [swimmerId, swimDate],
    );
    return rows[0]?.total ?? 0;
  }

  return {
    today,
    dayTotal,

    async swimmerByCode(code: string): Promise<Swimmer | null> {
      const rows = await db.query<Swimmer>('SELECT id::int AS id, name FROM swimmers WHERE code = $1', [code]);
      return rows[0] ?? null;
    },

    /** Log: add one swim. Sending the same requestId again changes nothing. */
    async logSwim(input: NewSwim): Promise<{ swim: Swim; duplicate: boolean; dayTotal: number }> {
      checkSwimDate(input.swimDate);
      checkYards(input.yards);
      const params = [input.swimmerId, input.swimDate, input.yards, input.rawPhrase, input.requestId];
      const inserted = await db.query<Swim>(
        `INSERT INTO swims (swimmer_id, swim_date, yards, raw_phrase, request_id)
         VALUES ($1, $2::date, $3, $4, $5)
         ON CONFLICT (request_id) DO NOTHING
         RETURNING ${SWIM_COLUMNS}`,
        params,
      );
      let swim = inserted[0];
      const duplicate = swim === undefined;
      if (swim === undefined) {
        const existing = await db.query<Swim>(`SELECT ${SWIM_COLUMNS} FROM swims WHERE request_id = $1`, [
          input.requestId,
        ]);
        swim = existing[0];
      }
      if (swim === undefined) throw new Error('The swim was neither inserted nor found.');
      return { swim, duplicate, dayTotal: await dayTotal(input.swimmerId, swim.swimDate) };
    },

    /**
     * Correct: replace every swim on one date with a single corrected day
     * total. The delete and the insert share a transaction, so there is never
     * a moment when the day is empty, and a failure leaves the old swims in place.
     */
    async correctDay(input: NewSwim): Promise<{ swim: Swim; replaced: number; duplicate: boolean }> {
      checkSwimDate(input.swimDate);
      checkYards(input.yards);
      return db.transaction(async (tx) => {
        const already = await tx.query<Swim>(`SELECT ${SWIM_COLUMNS} FROM swims WHERE request_id = $1`, [
          input.requestId,
        ]);
        if (already[0]) return { swim: already[0], replaced: 0, duplicate: true };

        const removed = await tx.query(
          'DELETE FROM swims WHERE swimmer_id = $1 AND swim_date = $2::date RETURNING id',
          [input.swimmerId, input.swimDate],
        );
        const inserted = await tx.query<Swim>(
          `INSERT INTO swims (swimmer_id, swim_date, yards, raw_phrase, request_id)
           VALUES ($1, $2::date, $3, $4, $5)
           RETURNING ${SWIM_COLUMNS}`,
          [input.swimmerId, input.swimDate, input.yards, input.rawPhrase, input.requestId],
        );
        const swim = inserted[0];
        if (swim === undefined) throw new Error('The corrected swim was not inserted.');
        return { swim, replaced: removed.length, duplicate: false };
      });
    },

    /** Delete the most recent swim: the one logged last, whatever its date. */
    async deleteMostRecent(swimmerId: number): Promise<Swim | null> {
      const rows = await db.query<Swim>(
        `DELETE FROM swims
          WHERE id = (SELECT id FROM swims
                       WHERE swimmer_id = $1
                       ORDER BY logged_at DESC, id DESC
                       LIMIT 1)
          RETURNING ${SWIM_COLUMNS}`,
        [swimmerId],
      );
      return rows[0] ?? null;
    },

    /** Delete every swim on a named date. Returns how many went. */
    async deleteDay(swimmerId: number, swimDate: string): Promise<number> {
      checkSwimDate(swimDate);
      const rows = await db.query(
        'DELETE FROM swims WHERE swimmer_id = $1 AND swim_date = $2::date RETURNING id',
        [swimmerId, swimDate],
      );
      return rows.length;
    },

    /** Query: the panel, as one statement. Weeks begin on Monday. */
    async panel(swimmerId: number): Promise<Panel> {
      const now = today();
      const rows = await db.query<{
        dayTotal: number;
        weekYards: number;
        weekSwims: number;
        monthYards: number;
        monthSwims: number;
        yearYards: number;
        yearSwims: number;
      }>(
        `WITH bounds AS (
           SELECT $2::date                            AS today,
                  date_trunc('week',  $2::date)::date AS week_start,
                  date_trunc('month', $2::date)::date AS month_start,
                  date_trunc('year',  $2::date)::date AS year_start
         )
         SELECT
           coalesce(sum(s.yards) FILTER (WHERE s.swim_date = b.today), 0)::int        AS "dayTotal",
           coalesce(sum(s.yards) FILTER (WHERE s.swim_date >= b.week_start), 0)::int  AS "weekYards",
           count(DISTINCT s.swim_date) FILTER (WHERE s.swim_date >= b.week_start)::int  AS "weekSwims",
           coalesce(sum(s.yards) FILTER (WHERE s.swim_date >= b.month_start), 0)::int AS "monthYards",
           count(DISTINCT s.swim_date) FILTER (WHERE s.swim_date >= b.month_start)::int AS "monthSwims",
           coalesce(sum(s.yards), 0)::int                                             AS "yearYards",
           count(DISTINCT s.swim_date)::int                                           AS "yearSwims"
         FROM bounds b
         LEFT JOIN swims s
                ON s.swimmer_id = $1
               AND s.swim_date BETWEEN b.year_start AND b.today`,
        [swimmerId, now],
      );
      const row = rows[0];
      if (row === undefined) throw new Error('The panel query returned no row.');
      return {
        today: now,
        dayTotal: row.dayTotal,
        weekToDate: { totalYards: row.weekYards, totalSwims: row.weekSwims },
        monthToDate: { totalYards: row.monthYards, totalSwims: row.monthSwims },
        yearToDate: { totalYards: row.yearYards, totalSwims: row.yearSwims },
      };
    },

    /**
     * Week by week: the last `weeks` completed weeks, most recent first. A
     * week with no swims still appears, with zeros, because generate_series
     * builds the calendar and the swims are joined onto it.
     */
    async weekByWeek(swimmerId: number, weeks = 12): Promise<WeekRow[]> {
      return db.query<WeekRow>(
        `WITH calendar AS (
           SELECT generate_series(
                    date_trunc('week', $2::date) - make_interval(weeks => $3::int),
                    date_trunc('week', $2::date) - interval '1 week',
                    interval '1 week'
                  )::date AS week_start
         )
         SELECT c.week_start::text               AS "weekStart",
                coalesce(sum(s.yards), 0)::int   AS "totalYards",
                count(DISTINCT s.swim_date)::int AS "totalSwims"
           FROM calendar c
           LEFT JOIN swims s
                  ON s.swimmer_id = $1
                 AND s.swim_date >= c.week_start
                 AND s.swim_date <  c.week_start + 7
          GROUP BY c.week_start
          ORDER BY c.week_start DESC`,
        [swimmerId, today(), weeks],
      );
    },

    /**
     * Put back swims from a file that exportCsv wrote. Each row keeps its own
     * request id, so importing the same file twice adds nothing the second
     * time, and importing over a half-damaged table fills only the gaps.
     */
    async importCsv(text: string): Promise<{ read: number; added: number }> {
      // A spreadsheet or a Windows shell may have put a byte-order mark first.
      const [header, ...rows] = parseCsv(text.replace(/^\uFEFF/, ''));
      if (header?.join(',') !== CSV_HEADER) throw new SwimRuleError(`The first line must be: ${CSV_HEADER}`);
      return db.transaction(async (tx) => {
        let added = 0;
        for (const [swimmer, swimDate, yards, rawPhrase, loggedAt, requestId] of rows) {
          const inserted = await tx.query(
            `INSERT INTO swims (swimmer_id, swim_date, yards, raw_phrase, logged_at, request_id)
             SELECT id, $2::date, $3::int, $4, $5::timestamptz, $6 FROM swimmers WHERE name = $1
             ON CONFLICT (request_id) DO NOTHING
             RETURNING id`,
            [swimmer, swimDate, yards, rawPhrase, loggedAt, requestId],
          );
          added += inserted.length;
        }
        return { read: rows.length, added };
      });
    },

    /** Export: every swim as CSV. The copy that outlives any restore window. */
    async exportCsv(): Promise<string> {
      const rows = await db.query<{
        swimmer: string;
        swimDate: string;
        yards: number;
        rawPhrase: string;
        loggedAt: string;
        requestId: string;
      }>(
        `SELECT w.name            AS swimmer,
                s.swim_date::text AS "swimDate",
                s.yards,
                s.raw_phrase      AS "rawPhrase",
                to_char(s.logged_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS "loggedAt",
                s.request_id      AS "requestId"
           FROM swims s
           JOIN swimmers w ON w.id = s.swimmer_id
          ORDER BY s.swim_date, s.id`,
      );
      const lines = rows.map((row) =>
        [row.swimmer, row.swimDate, row.yards, row.rawPhrase, row.loggedAt, row.requestId].map(csvField).join(','),
      );
      return [CSV_HEADER, ...lines].join('\n') + '\n';
    },
  };
}

/** Split CSV text into rows of fields. Handles quoted fields, doubled quotes and line breaks inside quotes. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  const endRow = () => {
    row.push(field);
    field = '';
    if (row.length > 1 || row[0] !== '') rows.push(row); // skip blank lines
    row = [];
  };
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"') quoted = true;
    else if (char === ',') {
      row.push(field);
      field = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[i + 1] === '\n') i += 1;
      endRow();
    } else field += char;
  }
  endRow();
  return rows;
}

function csvField(value: string | number): string {
  const text = String(value);
  return /[",\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}
