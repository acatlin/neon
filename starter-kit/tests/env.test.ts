import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { openDb, withVerifiedTls } from '@/lib/connect';
import { addDays, isIsoDate, todayIn } from '@/lib/dates';
import { databaseUrl, migrationUrl, MissingEnvError, modelName, SplitDatabaseError } from '@/lib/env';

describe('environment', () => {
  it('names the missing variable and how to get it', () => {
    expect(() => databaseUrl({})).toThrow(MissingEnvError);
    expect(() => databaseUrl({})).toThrow(/DATABASE_URL is not set. Run `vercel env pull .env.local`/);
  });

  it('migrates on the direct connection when there is one', () => {
    const pooled = 'postgresql://app:pw@ep-cool-rain-123456-pooler.us-east-1.aws.neon.tech/neondb';
    const direct = 'postgresql://app:pw@ep-cool-rain-123456.us-east-1.aws.neon.tech/neondb';
    expect(migrationUrl({ DATABASE_URL: pooled, DATABASE_URL_UNPOOLED: direct })).toBe(direct);
    expect(migrationUrl({ DATABASE_URL_UNPOOLED: direct })).toBe(direct);
    expect(migrationUrl({ DATABASE_URL: 'pglite:.data/swims' })).toBe('pglite:.data/swims');
  });

  it('refuses to migrate when the two connection strings name different databases', () => {
    const production = 'postgresql://app:hunter2-secret@ep-cool-rain-123456.us-east-1.aws.neon.tech/neondb';
    const branch = 'postgresql://app:hunter2-secret@ep-new-leaf-654321-pooler.us-east-1.aws.neon.tech/neondb';
    // A shell that aims DATABASE_URL at a branch must not migrate production.
    const aimedAtBranch = () => migrationUrl({ DATABASE_URL: branch, DATABASE_URL_UNPOOLED: production });
    expect(aimedAtBranch).toThrow(SplitDatabaseError);
    expect(aimedAtBranch).toThrow(
      'DATABASE_URL names ep-new-leaf-654321 and DATABASE_URL_UNPOOLED names ep-cool-rain-123456. ' +
        'Migrations use the second, so nothing was run. Set both to the database you mean.',
    );
    // The same for a local folder, and the message never shows a password.
    const aimedAtFolder = () => migrationUrl({ DATABASE_URL: 'pglite:.data/branch', DATABASE_URL_UNPOOLED: production });
    expect(aimedAtFolder).toThrow(/DATABASE_URL names pglite folder \.data\/branch and/);
    try {
      aimedAtBranch();
    } catch (error) {
      expect(String(error)).not.toContain('hunter2-secret');
    }
  });

  it('defaults to a Claude model and never to the stand-in', () => {
    expect(modelName({})).toBe('claude-opus-5-6');
    expect(modelName({ SWIMBOT_MODEL: 'scripted' })).toBe('scripted');
  });

  it('refuses a local database on Vercel instead of quietly using one', async () => {
    process.env.VERCEL = '1';
    try {
      await expect(openDb('pglite:')).rejects.toThrow(/exists only on your own machine/);
    } finally {
      delete process.env.VERCEL;
    }
  });

  it('asks node-postgres for verify-full by name and changes nothing else', () => {
    const neon = 'postgresql://app:pw@ep-cool-rain-123456-pooler.us-east-1.aws.neon.tech/neondb';
    expect(withVerifiedTls(`${neon}?channel_binding=require&sslmode=require`)).toBe(
      `${neon}?channel_binding=require&sslmode=verify-full`,
    );
    expect(withVerifiedTls(`${neon}?sslmode=verify-full`)).toBe(`${neon}?sslmode=verify-full`);
    expect(withVerifiedTls(`${neon}?sslmode=disable`)).toBe(`${neon}?sslmode=disable`);
    expect(withVerifiedTls(neon)).toBe(neon);
  });

  it('keeps every variable off the browser bundle', () => {
    const root = path.join(__dirname, '..');
    const files = ['app', 'lib', 'scripts'].flatMap((folder) =>
      readdirSync(path.join(root, folder), { recursive: true, encoding: 'utf8' })
        .filter((name) => /\.(ts|tsx)$/.test(name))
        .map((name) => path.join(root, folder, name)),
    );
    expect(files.length).toBeGreaterThan(10);
    for (const file of [...files, path.join(root, '.env.example')]) {
      if (file === path.join(root, 'lib', 'env.ts')) continue; // the one file that explains the rule
      expect(readFileSync(file, 'utf8'), file).not.toContain('NEXT_PUBLIC_');
    }
  });
});

describe('dates', () => {
  it('finds today in the swimmers zone on both sides of midnight UTC', () => {
    expect(todayIn('America/New_York', new Date('2026-12-17T01:30:00Z'))).toBe('2026-12-16');
    expect(todayIn('America/New_York', new Date('2026-12-17T05:30:00Z'))).toBe('2026-12-17');
    expect(todayIn('UTC', new Date('2026-12-17T01:30:00Z'))).toBe('2026-12-17');
  });

  it('accepts only real dates in YYYY-MM-DD', () => {
    expect(isIsoDate('2026-12-16')).toBe(true);
    expect(isIsoDate('2026-02-29')).toBe(false);
    expect(isIsoDate('12/16/2026')).toBe(false);
    expect(isIsoDate(20261216)).toBe(false);
  });

  it('steps across a month boundary', () => {
    expect(addDays('2026-12-01', -1)).toBe('2026-11-30');
  });
});
