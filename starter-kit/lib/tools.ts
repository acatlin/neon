import type Anthropic from '@anthropic-ai/sdk';
import { isIsoDate } from './dates';
import { SwimRuleError, type SwimStore, type Swimmer } from './store';

// The tool contract: the only doors between the model and the database.
//
// The model chooses a tool and fills in its arguments. It never writes SQL,
// and it never says whose swims these are: the swimmer comes from the request,
// in code. Whatever arrives here is treated like any other untrusted input.

type Tool = Anthropic.Beta.Messages.BetaTool;

const DATE = { type: 'string', description: 'A calendar date written as YYYY-MM-DD.' } as const;
const DISTANCE = {
  amount: { type: 'number', description: 'The distance in the unit below. Do not convert between units.' },
  unit: { type: 'string', enum: ['yards', 'meters'] },
  raw_phrase: {
    type: 'string',
    description: "The swimmer's own words for the distance, for example \"2,000 yards\" or \"a mile\".",
  },
} as const;

export const TOOLS: Tool[] = [
  {
    name: 'log_swim',
    description:
      'Record one new swim for the swimmer who is talking. Call it as soon as they say how far they swam. Do not use it to fix an earlier entry: that is correct_day.',
    strict: true,
    input_schema: {
      type: 'object',
      additionalProperties: false,
      required: ['date', 'amount', 'unit', 'raw_phrase'],
      properties: { date: DATE, ...DISTANCE },
    },
  },
  {
    name: 'correct_day',
    description:
      'Replace every swim on one date with a single corrected day total. Call it when the swimmer says an earlier entry was wrong.',
    strict: true,
    input_schema: {
      type: 'object',
      additionalProperties: false,
      required: ['date', 'amount', 'unit', 'raw_phrase'],
      properties: { date: DATE, ...DISTANCE },
    },
  },
  {
    name: 'delete_swims',
    description:
      'Delete swims. "most_recent" removes the one swim logged last and needs no date. "whole_day" removes every swim on the given date.',
    strict: true,
    input_schema: {
      type: 'object',
      additionalProperties: false,
      required: ['which', 'date'],
      properties: {
        which: { type: 'string', enum: ['most_recent', 'whole_day'] },
        date: { type: ['string', 'null'], description: 'YYYY-MM-DD for whole_day, otherwise null.' },
      },
    },
  },
  {
    name: 'query_swims',
    description:
      'Read totals. "panel" gives today, week to date, month to date and year to date. "week_by_week" gives the last 12 completed weeks. "day" gives one date. Call it before stating any number.',
    strict: true,
    input_schema: {
      type: 'object',
      additionalProperties: false,
      required: ['view', 'date'],
      properties: {
        view: { type: 'string', enum: ['panel', 'week_by_week', 'day'] },
        date: { type: ['string', 'null'], description: 'YYYY-MM-DD for day, otherwise null.' },
      },
    },
  },
];

/** Meters are converted here, in code, and never stored. */
export const YARDS_PER_METER = 1.0936;

export type ToolContext = {
  store: SwimStore;
  swimmer: Swimmer;
  /** Unique to this tool call and the same on a retry: the idempotency key. */
  requestId: string;
};

export type ToolOutcome = { content: string; isError: boolean };

/**
 * Run one tool call. A broken rule comes back as an error the model can read
 * and explain. A broken database is thrown, so the request fails loudly
 * instead of the model apologising for something it cannot see.
 */
export async function executeTool(ctx: ToolContext, name: string, input: unknown): Promise<ToolOutcome> {
  try {
    return { content: JSON.stringify(await run(ctx, name, input)), isError: false };
  } catch (error) {
    if (error instanceof SwimRuleError || error instanceof ToolInputError) {
      return { content: error.message, isError: true };
    }
    throw error;
  }
}

async function run(ctx: ToolContext, name: string, input: unknown): Promise<Record<string, unknown>> {
  const { store, swimmer } = ctx;
  const args = asRecord(input);

  switch (name) {
    case 'log_swim': {
      const swim = distance(args);
      const result = await store.logSwim({ swimmerId: swimmer.id, ...swim, requestId: ctx.requestId });
      return {
        summary: `${result.duplicate ? 'Already logged' : 'Logged'} ${yd(result.swim.yards)} on ${result.swim.swimDate}. Day total: ${yd(result.dayTotal)}.`,
        ...result,
      };
    }
    case 'correct_day': {
      const swim = distance(args);
      const result = await store.correctDay({ swimmerId: swimmer.id, ...swim, requestId: ctx.requestId });
      return {
        summary: `${swim.swimDate} now stands at ${yd(result.swim.yards)}, replacing ${result.replaced} earlier ${result.replaced === 1 ? 'swim' : 'swims'}.`,
        ...result,
      };
    }
    case 'delete_swims': {
      const which = oneOf(args, 'which', ['most_recent', 'whole_day'] as const);
      if (which === 'most_recent') {
        const removed = await store.deleteMostRecent(swimmer.id);
        return {
          summary: removed
            ? `Deleted the most recent swim: ${yd(removed.yards)} on ${removed.swimDate}.`
            : 'There was no swim to delete.',
          removed,
        };
      }
      const swimDate = date(args);
      const count = await store.deleteDay(swimmer.id, swimDate);
      return { summary: `Deleted ${count} ${count === 1 ? 'swim' : 'swims'} on ${swimDate}.`, count };
    }
    case 'query_swims': {
      const view = oneOf(args, 'view', ['panel', 'week_by_week', 'day'] as const);
      if (view === 'week_by_week') {
        const weeks = await store.weekByWeek(swimmer.id);
        const best = weeks.reduce((top, week) => (week.totalYards > top.totalYards ? week : top));
        const verdict =
          best.totalYards === 0
            ? 'No swims in any of them.'
            : `Best week began ${best.weekStart}: ${yd(best.totalYards)}.`;
        return { summary: `Last ${weeks.length} completed weeks, most recent first. ${verdict}`, weeks };
      }
      if (view === 'day') {
        const swimDate = date(args);
        const total = await store.dayTotal(swimmer.id, swimDate);
        return { summary: `${swimDate}: ${yd(total)}.`, swimDate, total };
      }
      const panel = await store.panel(swimmer.id);
      return {
        summary: `Today ${yd(panel.dayTotal)}. Week to date ${yd(panel.weekToDate.totalYards)} over ${days(panel.weekToDate.totalSwims)}. Month to date ${yd(panel.monthToDate.totalYards)}. Year to date ${yd(panel.yearToDate.totalYards)} over ${days(panel.yearToDate.totalSwims)}.`,
        panel,
      };
    }
    default:
      throw new ToolInputError(`There is no tool called ${name}.`);
  }
}

class ToolInputError extends Error {}

function asRecord(input: unknown): Record<string, unknown> {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    throw new ToolInputError('The tool input must be an object.');
  }
  return input as Record<string, unknown>;
}

function date(args: Record<string, unknown>): string {
  if (!isIsoDate(args.date)) throw new ToolInputError('date must be a real date written as YYYY-MM-DD.');
  return args.date;
}

function oneOf<const T extends readonly string[]>(args: Record<string, unknown>, key: string, allowed: T): T[number] {
  const value = args[key];
  if (typeof value !== 'string' || !allowed.includes(value)) {
    throw new ToolInputError(`${key} must be one of: ${allowed.join(', ')}.`);
  }
  return value;
}

/** Turn the model's distance into canonical whole yards. */
function distance(args: Record<string, unknown>): { swimDate: string; yards: number; rawPhrase: string } {
  const unit = oneOf(args, 'unit', ['yards', 'meters'] as const);
  const { amount, raw_phrase: rawPhrase } = args;
  if (typeof amount !== 'number' || !Number.isFinite(amount)) throw new ToolInputError('amount must be a number.');
  if (typeof rawPhrase !== 'string' || rawPhrase.trim() === '' || rawPhrase.length > 200) {
    throw new ToolInputError("raw_phrase must be the swimmer's own short phrase.");
  }
  const yards = Math.round(unit === 'meters' ? amount * YARDS_PER_METER : amount);
  return { swimDate: date(args), yards, rawPhrase: rawPhrase.trim() };
}

const yd = (yards: number) => `${yards.toLocaleString('en-US')} yards`;
const days = (count: number) => `${count} swim ${count === 1 ? 'day' : 'days'}`;
