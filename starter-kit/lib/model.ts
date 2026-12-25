import Anthropic from '@anthropic-ai/sdk';
import type { AskModel } from './chat';
import { modelName } from './env';
import { scriptedModel } from './scripted-model';

let client: Anthropic | undefined;

/**
 * Who answers. SWIMBOT_MODEL=scripted picks the keyless stand-in, on purpose
 * and by name. Anything else is a Claude model id, and the SDK finds its
 * credentials in the environment (ANTHROPIC_API_KEY on Vercel).
 */
export function chooseModel(): { model: string; ask: AskModel } {
  const model = modelName();
  if (model === 'scripted') return { model, ask: scriptedModel };
  client ??= new Anthropic();
  const anthropic = client;
  return { model, ask: (params) => anthropic.beta.messages.create(params) };
}
