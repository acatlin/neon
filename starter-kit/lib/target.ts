/** A `pglite:` URL is this kit's own convention for "no account, on this machine". */
export const PGLITE_SCHEME = 'pglite:';

/**
 * Say where a connection string points without ever showing its password.
 * A Neon host begins with the endpoint id, such as ep-cool-rain-123456, and
 * the pooled host adds -pooler. Each branch has its own endpoint, so the id
 * tells you which branch you are talking to.
 */
export function describeTarget(url: string): { endpoint: string; pooled: boolean; label: string } {
  if (url.startsWith(PGLITE_SCHEME)) {
    const folder = url.slice(PGLITE_SCHEME.length);
    const endpoint = folder ? `pglite folder ${folder}` : 'pglite in memory';
    return { endpoint, pooled: false, label: endpoint };
  }
  let host: string;
  try {
    host = new URL(url).hostname;
  } catch {
    return { endpoint: 'unreadable', pooled: false, label: 'a connection string that is not a URL' };
  }
  const first = host.split('.')[0] ?? host;
  const pooled = first.endsWith('-pooler');
  const endpoint = pooled ? first.slice(0, -'-pooler'.length) : first;
  return { endpoint, pooled, label: `${endpoint} (${pooled ? 'pooled' : 'direct'} connection)` };
}
