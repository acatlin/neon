import type Anthropic from '@anthropic-ai/sdk';
import { addDays } from './dates';
import type { AskModel } from './chat';

// A stand-in for Claude that needs no key. It recognises a handful of fixed
// phrasings and answers with the same message shapes the API returns, so the
// whole path (request, tool call, SQL, reply) can run in class and in tests.
// It is not a language model. Set SWIMBOT_MODEL=scripted to choose it.

type Message = Anthropic.Beta.Messages.BetaMessage;
type Block = Record<string, unknown>;

export const scriptedModel: AskModel = async (params) => {
  const last = params.messages.at(-1);
  const system = typeof params.system === 'string' ? params.system : '';
  const today = /Today is \w+ (\d{4}-\d{2}-\d{2})/.exec(system)?.[1] ?? '1970-01-01';

  // Second half of a turn: the tool results have arrived, so say what they said.
  if (last && Array.isArray(last.content)) {
    const results = last.content.flatMap((block) => (block.type === 'tool_result' ? [block] : []));
    const lines = results.map((result) => {
      const content = typeof result.content === 'string' ? result.content : '';
      if (result.is_error) return `I could not do that: ${content}`;
      const parsed = JSON.parse(content) as { summary?: string };
      return parsed.summary ?? 'Done.';
    });
    return reply([{ type: 'text', text: lines.join(' ') }], 'end_turn');
  }

  // First half: read the swimmer's sentence and pick a tool.
  const text = (typeof last?.content === 'string' ? last.content : '').toLowerCase();
  const call = chooseTool(text, today);
  if (call === null) {
    return reply(
      [{ type: 'text', text: 'I can log a swim, correct a day, delete swims, or total them up.' }],
      'end_turn',
    );
  }
  return reply([{ type: 'tool_use', id: `toolu_scripted_${Date.now()}`, ...call }], 'tool_use');
};

function chooseTool(text: string, today: string): { name: string; input: Block } | null {
  const dated = /\b(\d{4}-\d{2}-\d{2})\b/.exec(text)?.[1];
  const day = dated ?? (text.includes('yesterday') ? addDays(today, -1) : today);
  const distance = /(\d[\d,]*(?:\.\d+)?)\s*(yards?|yds?|meters?|metres?|m|lengths?)\b/.exec(text);

  if (/\b(delete|remove|undo)\b/.test(text)) {
    const wholeDay = /\b(all|every|everything)\b/.test(text) || dated !== undefined;
    return {
      name: 'delete_swims',
      input: wholeDay ? { which: 'whole_day', date: day } : { which: 'most_recent', date: null },
    };
  }
  if (distance) {
    const [phrase, digits = '0', unitWord = 'yards'] = distance;
    const input = {
      date: day,
      amount: Number(digits.replaceAll(',', '')),
      // "lengths" is not in the tool contract yet. Adding it is the assignment.
      unit: unitWord.startsWith('y') ? 'yards' : unitWord.startsWith('l') ? 'lengths' : 'meters',
      raw_phrase: phrase,
    };
    const fixing = /\b(correct|actually|should|change|fix)\b/.test(text);
    return { name: fixing ? 'correct_day' : 'log_swim', input };
  }
  if (/week by week|weekly|each week/.test(text)) {
    return { name: 'query_swims', input: { view: 'week_by_week', date: null } };
  }
  if (/\b(how|total|totals|far|panel|progress)\b/.test(text)) {
    return dated || text.includes('yesterday')
      ? { name: 'query_swims', input: { view: 'day', date: day } }
      : { name: 'query_swims', input: { view: 'panel', date: null } };
  }
  return null;
}

function reply(content: Block[], stopReason: 'end_turn' | 'tool_use'): Message {
  const message = {
    id: 'msg_scripted',
    type: 'message',
    role: 'assistant',
    model: 'scripted',
    content,
    stop_reason: stopReason,
    stop_sequence: null,
    usage: { input_tokens: 0, output_tokens: 0 },
  };
  return message as unknown as Message;
}
