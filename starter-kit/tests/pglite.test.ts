import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { lockFolder, pgliteDb } from '@/lib/db-pglite';
import { describeTarget } from '@/lib/target';

const scratch = () => path.join(mkdtempSync(path.join(tmpdir(), 'kit-pglite-')), 'nested', 'swims');

describe('a local database folder', () => {
  it('keeps its data between one open and the next', async () => {
    const folder = scratch();
    const first = await pgliteDb(folder);
    await first.exec("CREATE TABLE note (body text); INSERT INTO note VALUES ('still here');");
    await first.close();
    const second = await pgliteDb(folder);
    expect(await second.query('SELECT body FROM note')).toEqual([{ body: 'still here' }]);
    await second.close();
  });

  it('refuses a second owner while the first is alive, and says who it is', () => {
    const folder = scratch();
    const release = lockFolder(folder);
    expect(() => lockFolder(folder)).toThrow(`already open in process ${process.pid}`);
    release();
    expect(existsSync(`${folder}.lock`)).toBe(false);
  });

  it('takes over a lock left behind by a process that has gone', () => {
    const folder = scratch();
    mkdirSync(path.dirname(folder), { recursive: true });
    writeFileSync(`${folder}.lock`, '99999999'); // no process has this id
    const release = lockFolder(folder);
    expect(existsSync(`${folder}.lock`)).toBe(true);
    release();
  });
});

describe('describing a connection string', () => {
  it('names the endpoint and the kind of connection, and never the password', () => {
    const pooled = describeTarget('postgresql://app:s3cret@ep-cool-rain-123456-pooler.us-east-1.aws.neon.tech/neondb');
    const direct = describeTarget('postgresql://app:s3cret@ep-cool-rain-123456.us-east-1.aws.neon.tech/neondb');
    expect(pooled).toEqual({ endpoint: 'ep-cool-rain-123456', pooled: true, label: 'ep-cool-rain-123456 (pooled connection)' });
    expect(direct.label).toBe('ep-cool-rain-123456 (direct connection)');
    expect(JSON.stringify([pooled, direct])).not.toContain('s3cret');
  });

  it('copes with a local database and with nonsense', () => {
    expect(describeTarget('pglite:.data/swims').label).toBe('pglite folder .data/swims');
    expect(describeTarget('pglite:').label).toBe('pglite in memory');
    expect(describeTarget('not a url').endpoint).toBe('unreadable');
  });
});
