import type Anthropic from '@anthropic-ai/sdk';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { runTurn, systemPrompt, type AskModel } from '@/lib/chat';
import type { OpenDb } from '@/lib/db';
import { scriptedModel } from '@/lib/scripted-model';
import { makeStore, type SwimStore } from '@/lib/store';
import { executeTool, TOOLS } from '@/lib/tools';
import { ada, ben, freshDatabase, WEDNESDAY } from './helpers';

type Message = Anthropic.Beta.Messages.BetaMessage;

let db: OpenDb;
let store: SwimStore;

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

const say = (text: string, requestId: string, swimmer = ada, ask: AskModel = scriptedModel) =>
  runTurn({ ask, model: 'scripted', store, swimmer, text, requestId });

describe('the tool contract', () => {
  it('is strict: every property is required and nothing extra is allowed', () => {
    for (const tool of TOOLS) {
      const schema = tool.input_schema as unknown as {
        properties: object;
        required: string[];
        additionalProperties: boolean;
      };
      expect(tool.strict).toBe(true);
      expect(schema.additionalProperties).toBe(false);
      expect([...schema.required].sort()).toEqual(Object.keys(schema.properties).sort());
    }
  });

  it('never lets the model name the swimmer', () => {
    expect(JSON.stringify(TOOLS)).not.toMatch(/swimmer_id|swimmerId|"swimmer"/);
  });

  it('converts meters in code and keeps the raw phrase', async () => {
    const outcome = await executeTool({ store, swimmer: ada, requestId: 'm1' }, 'log_swim', {
      date: '2026-12-16',
      amount: 1500,
      unit: 'meters',
      raw_phrase: '1500 m',
    });
    expect(outcome.isError).toBe(false);
    const rows = await db.query('SELECT yards, raw_phrase FROM swims');
    expect(rows).toEqual([{ yards: 1640, raw_phrase: '1500 m' }]);
  });

  it('returns a broken rule as an error the model can read', async () => {
    const future = await executeTool({ store, swimmer: ada, requestId: 'e1' }, 'log_swim', {
      date: '2027-01-01',
      amount: 1000,
      unit: 'yards',
      raw_phrase: '1000 yards',
    });
    expect(future).toEqual({ isError: true, content: '2027-01-01 is in the future. Today is 2026-12-16.' });
    const junk = await executeTool({ store, swimmer: ada, requestId: 'e2' }, 'log_swim', {
      date: "2026-12-16'; DROP TABLE swims; --",
      amount: 1000,
      unit: 'yards',
      raw_phrase: 'x',
    });
    expect(junk.isError).toBe(true);
    expect(await db.query('SELECT 1 FROM swims')).toEqual([]);
  });

  it('refuses a unit the contract does not list, whoever sends it', async () => {
    const outcome = await executeTool({ store, swimmer: ada, requestId: 'u1' }, 'log_swim', {
      date: '2026-12-16',
      amount: 8,
      unit: 'furlongs',
      raw_phrase: '8 furlongs',
    });
    expect(outcome.isError).toBe(true);
    expect(outcome.content).toMatch(/^unit must be one of: /);
  });

  it('throws when the database itself fails, rather than telling the model', async () => {
    const broken = makeStore(
      { query: () => Promise.reject(new Error('connection refused')), exec: db.exec, transaction: db.transaction },
      () => WEDNESDAY,
    );
    await expect(
      executeTool({ store: broken, swimmer: ada, requestId: 'x' }, 'query_swims', { view: 'panel', date: null }),
    ).rejects.toThrow('connection refused');
  });
});

describe('a turn of conversation', () => {
  it('logs a swim and answers from the tool result', async () => {
    const turn = await say('I swam 2,000 yards today', 'msg-1');
    expect(turn.calls.map((call) => call.name)).toEqual(['log_swim']);
    expect(turn.reply).toBe('Logged 2,000 yards on 2026-12-16. Day total: 2,000 yards.');
    expect(await store.dayTotal(ada.id, '2026-12-16')).toBe(2000);
  });

  it('does not log twice when the same message is sent again', async () => {
    await say('I swam 2,000 yards today', 'msg-1');
    const retry = await say('I swam 2,000 yards today', 'msg-1');
    expect(retry.reply).toBe('Already logged 2,000 yards on 2026-12-16. Day total: 2,000 yards.');
    expect(await store.dayTotal(ada.id, '2026-12-16')).toBe(2000);
  });

  it('keeps the two swimmers apart', async () => {
    await say('I swam 2,000 yards today', 'msg-1', ada);
    await say('did 3000 yards yesterday', 'msg-2', ben);
    expect((await store.panel(ada.id)).weekToDate.totalYards).toBe(2000);
    expect((await store.panel(ben.id)).weekToDate.totalYards).toBe(3000);
  });

  it('corrects, queries and deletes', async () => {
    await say('I swam 2,000 yards today', 'msg-1');
    const fixed = await say('actually it should be 1800 yards today', 'msg-2');
    expect(fixed.reply).toBe('2026-12-16 now stands at 1,800 yards, replacing 1 earlier swim.');
    const panel = await say('how am I doing?', 'msg-3');
    expect(panel.reply).toContain('Week to date 1,800 yards over 1 swim day.');
    const gone = await say('delete my last swim', 'msg-4');
    expect(gone.reply).toBe('Deleted the most recent swim: 1,800 yards on 2026-12-16.');
  });

  it('tells the model the date in the swimmers zone', () => {
    expect(systemPrompt(ada, '2026-12-16')).toContain('Today is Wednesday 2026-12-16 (America/New_York).');
  });

  it('runs no tool when the model stops for any reason but tool use', async () => {
    const refused: AskModel = async () =>
      ({
        content: [{ type: 'tool_use', id: 'toolu_1', name: 'delete_swims', input: { which: 'most_recent', date: null } }],
        stop_reason: 'refusal',
      }) as unknown as Message;
    await say('I swam 2,000 yards today', 'msg-1');
    const turn = await say('anything', 'msg-2', ada, refused);
    expect(turn.calls).toEqual([]);
    expect(turn.stopReason).toBe('refusal');
    expect(await store.dayTotal(ada.id, '2026-12-16')).toBe(2000);
  });

  it('stops a model that never finishes', async () => {
    let asked = 0;
    const looping: AskModel = async () => {
      asked += 1;
      return {
        content: [{ type: 'tool_use', id: `toolu_${asked}`, name: 'query_swims', input: { view: 'panel', date: null } }],
        stop_reason: 'tool_use',
      } as unknown as Message;
    };
    const turn = await say('loop', 'msg-1', ada, looping);
    expect(asked).toBe(6);
    expect(turn.stopReason).toBe('step_limit');
  });
});
