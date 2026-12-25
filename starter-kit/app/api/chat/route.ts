import { runTurn } from '@/lib/chat';
import { getDb } from '@/lib/connect';
import { badRequest, failure } from '@/lib/http';
import { chooseModel } from '@/lib/model';
import { makeStore } from '@/lib/store';

// POST /api/chat   { code, message, messageId }
// One turn of conversation. The swimmer is whoever owns the four-digit code:
// the model is never asked, and never told, whose swims it is changing.

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return badRequest('Send a JSON body.');
  }
  const { code, message, messageId } = body ?? {};
  if (typeof code !== 'string' || !/^\d{4}$/.test(code)) return badRequest('code must be four digits.');
  if (typeof message !== 'string' || message.trim() === '' || message.length > 500) {
    return badRequest('message must be 1 to 500 characters.');
  }
  // The browser makes one id per message and sends the same id again on a retry.
  if (typeof messageId !== 'string' || !/^[\w-]{8,64}$/.test(messageId)) {
    return badRequest('messageId must be 8 to 64 letters, digits, hyphens or underscores.');
  }

  try {
    const store = makeStore(await getDb());
    const swimmer = await store.swimmerByCode(code);
    if (!swimmer) return badRequest('No swimmer has that code.', 401);

    const { model, ask } = chooseModel();
    const turn = await runTurn({ ask, model, store, swimmer, text: message.trim(), requestId: messageId });
    return Response.json({
      ok: true,
      swimmer: swimmer.name,
      model,
      reply: turn.reply,
      tools: turn.calls.map((call) => ({ name: call.name, isError: call.isError })),
      panel: await store.panel(swimmer.id),
    });
  } catch (error) {
    return failure(error, 'chat');
  }
}
