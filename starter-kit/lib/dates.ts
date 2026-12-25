// "Today" is a decision, not a fact. The database keeps time in UTC, where at
// 8 pm in New York it is already tomorrow, and a Vercel Function's time zone
// is not yours to set: TZ is a reserved variable name. The swimmers live in
// one time zone, so the kit works out the swim day in that zone, in code, and
// hands SQL a plain date. Nothing in the queries depends on the database's
// time zone setting or on the server's.

export const SWIM_ZONE = 'America/New_York';

export type Clock = () => Date;

export const systemClock: Clock = () => new Date();

/** The calendar date in `zone` at the instant `now`, as YYYY-MM-DD. */
export function todayIn(zone: string, now: Date): string {
  // The en-CA locale writes dates as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

/** True for a real calendar date written as YYYY-MM-DD. */
export function isIsoDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

/** Add whole days to a YYYY-MM-DD date. */
export function addDays(date: string, days: number): string {
  const parsed = new Date(`${date}T00:00:00Z`);
  parsed.setUTCDate(parsed.getUTCDate() + days);
  return parsed.toISOString().slice(0, 10);
}
