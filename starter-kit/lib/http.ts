import Anthropic from '@anthropic-ai/sdk';
import { MissingEnvError } from './env';

/**
 * Turn a failure into a response. The caller gets a short, safe sentence. The
 * detail goes to the function log, where only the project's owners can read
 * it: an error from a database driver can name a host or a table.
 */
export function failure(error: unknown, where: string): Response {
  console.error(`[${where}]`, error);
  if (error instanceof MissingEnvError) {
    return Response.json({ ok: false, error: error.message }, { status: 503 });
  }
  if (error instanceof Anthropic.APIError) {
    const status = error instanceof Anthropic.RateLimitError ? 429 : 502;
    return Response.json({ ok: false, error: 'The model could not answer just now. Nothing was changed.' }, { status });
  }
  return Response.json({ ok: false, error: 'The swim store is not reachable just now.' }, { status: 503 });
}

export function badRequest(message: string, status = 400): Response {
  return Response.json({ ok: false, error: message }, { status });
}
