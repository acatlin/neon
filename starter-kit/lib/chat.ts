import type Anthropic from '@anthropic-ai/sdk';
import { SWIM_ZONE } from './dates';
import type { SwimStore, Swimmer } from './store';
import { executeTool, TOOLS } from './tools';

// One turn of conversation: the swimmer says something, the model asks for
// tools, this code runs them against the store, and the model answers.

type Params = Anthropic.Beta.Messages.MessageCreateParamsNonStreaming;
type Message = Anthropic.Beta.Messages.BetaMessage;
type MessageParam = Anthropic.Beta.Messages.BetaMessageParam;
type ToolUse = Anthropic.Beta.Messages.BetaToolUseBlock;
type ToolResult = Anthropic.Beta.Messages.BetaToolResultBlockParam;

/** Anything that can answer a Messages request: Claude, or the scripted stand-in. */
export type AskModel = (params: Params) => Promise<Message>;

export type TurnInput = {
  ask: AskModel;
  model: string;
  store: SwimStore;
  swimmer: Swimmer;
  text: string;
  /** Made by the browser, one per message, and resent unchanged on a retry. */
  requestId: string;
};

export type ToolCall = { name: string; input: unknown; result: string; isError: boolean };
export type TurnResult = { reply: string; calls: ToolCall[]; stopReason: string | null };

// A swim log needs one or two tool calls. The cap stops a confused loop from running up a bill.
const MAX_STEPS = 6;

// Settings that depend on the model. An id that is not listed gets the plain request.
const MODEL_EXTRAS: Record<string, Partial<Params>> = {
  'claude-opus-5-6': {
    // Logging a swim is simple work, so ask for the lightest reasoning.
    output_config: { effort: 'low' },
    // If a safety classifier declines a request, let the API retry it on the fallback it recommends.
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
  },
  'claude-haiku-5-5': { output_config: { effort: 'low' } },
};

export function systemPrompt(swimmer: Swimmer, today: string): string {
  const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: 'UTC' }).format(
    new Date(`${today}T12:00:00Z`),
  );
  return [
    `You are swimbot, a swim log for two training partners. You are talking to ${swimmer.name}.`,
    `Today is ${weekday} ${today} (${SWIM_ZONE}). Weeks begin on Monday.`,
    'When they tell you about a swim, call log_swim straight away. Do not ask for confirmation first.',
    'Use correct_day to replace a day with one corrected total, delete_swims to remove swims, and query_swims for any question about totals.',
    'Every number you state must come from a tool result in this conversation.',
    'If a tool returns an error, say what it means in plain words and change nothing else.',
    'Reply in one or two short sentences.',
  ].join('\n');
}

export async function runTurn(input: TurnInput): Promise<TurnResult> {
  const { ask, model, store, swimmer, text, requestId } = input;
  const messages: MessageParam[] = [{ role: 'user', content: text }];
  const calls: ToolCall[] = [];

  for (let step = 0; step < MAX_STEPS; step += 1) {
    const response = await ask({
      model,
      max_tokens: 16_000,
      system: systemPrompt(swimmer, store.today()),
      tools: TOOLS,
      messages,
      ...MODEL_EXTRAS[model],
    });

    if (response.stop_reason === 'end_turn') {
      return { reply: textOf(response), calls, stopReason: response.stop_reason };
    }
    // Tools run only when the model stopped in order to use them. Any other
    // stop (a refusal, the token limit) can leave a half-written call behind.
    if (response.stop_reason !== 'tool_use') {
      return {
        reply: 'I could not finish that. Nothing more was changed, so please try again.',
        calls,
        stopReason: response.stop_reason,
      };
    }

    // Send the assistant turn back exactly as it came, thinking blocks included.
    messages.push({ role: 'assistant', content: response.content });

    const results: ToolResult[] = [];
    for (const block of response.content) {
      if (!isToolUse(block)) continue;
      // The key names the swimmer, the message and the position of the call in
      // the turn. A retry of the same message rebuilds exactly the same keys.
      const outcome = await executeTool(
        { store, swimmer, requestId: `${swimmer.id}:${requestId}:${calls.length}` },
        block.name,
        block.input,
      );
      calls.push({ name: block.name, input: block.input, result: outcome.content, isError: outcome.isError });
      results.push({
        type: 'tool_result',
        tool_use_id: block.id,
        content: outcome.content,
        ...(outcome.isError ? { is_error: true } : {}),
      });
    }
    // Every result goes back in one user message.
    messages.push({ role: 'user', content: results });
  }

  return { reply: 'That took too many steps, so I stopped. Please try again.', calls, stopReason: 'step_limit' };
}

function isToolUse(block: Message['content'][number]): block is ToolUse {
  return block.type === 'tool_use';
}

function textOf(message: Message): string {
  return message.content
    .flatMap((block) => (block.type === 'text' ? [block.text] : []))
    .join('')
    .trim();
}
