import { getDb } from '@/lib/connect';
import { badRequest, failure } from '@/lib/http';
import { makeStore } from '@/lib/store';

// GET /api/panel   with the header  x-swimmer-code: 1111
// The totals, read straight from Postgres with no model involved.
// Reading a request header also tells Next.js this route runs per request.

export async function GET(request: Request) {
  const code = request.headers.get('x-swimmer-code') ?? '';
  if (!/^\d{4}$/.test(code)) return badRequest('Send the four-digit code in the x-swimmer-code header.');
  try {
    const store = makeStore(await getDb());
    const swimmer = await store.swimmerByCode(code);
    if (!swimmer) return badRequest('No swimmer has that code.', 401);
    const [panel, weeks] = await Promise.all([store.panel(swimmer.id), store.weekByWeek(swimmer.id, 4)]);
    return Response.json({ ok: true, swimmer: swimmer.name, panel, weeks });
  } catch (error) {
    return failure(error, 'panel');
  }
}
