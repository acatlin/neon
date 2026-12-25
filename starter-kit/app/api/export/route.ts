import { getDb } from '@/lib/connect';
import { badRequest, failure } from '@/lib/http';
import { makeStore } from '@/lib/store';

// GET /api/export   with the header  x-swimmer-code: 1111
// Every swim as a CSV file. A database you can restore for six hours is not a
// backup; a file you downloaded last week is.

export async function GET(request: Request) {
  const code = request.headers.get('x-swimmer-code') ?? '';
  if (!/^\d{4}$/.test(code)) return badRequest('Send the four-digit code in the x-swimmer-code header.');
  try {
    const store = makeStore(await getDb());
    if (!(await store.swimmerByCode(code))) return badRequest('No swimmer has that code.', 401);
    return new Response(await store.exportCsv(), {
      headers: {
        'content-type': 'text/csv; charset=utf-8',
        'content-disposition': `attachment; filename="swims-${store.today()}.csv"`,
        'cache-control': 'no-store',
      },
    });
  } catch (error) {
    return failure(error, 'export');
  }
}
