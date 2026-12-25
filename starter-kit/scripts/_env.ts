import { existsSync } from 'node:fs';

/**
 * Next.js reads .env.local by itself. A plain script does not, so each script
 * calls this first. A variable that is already set in the shell wins, which is
 * how you point one command at another branch. Set both strings: migrations
 * use the second, and the kit refuses to migrate when the two disagree.
 *
 *   DATABASE_URL="$BRANCH" DATABASE_URL_UNPOOLED="$BRANCH" npm run db:migrate
 */
export function loadLocalEnv(): void {
  for (const file of ['.env.local', '.env']) {
    if (existsSync(file)) process.loadEnvFile(file);
  }
}

/** Run a script's main function and turn a failure into one readable line. */
export function run(main: () => Promise<void>): void {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? `${error.name}: ${error.message}` : error);
    process.exitCode = 1;
  });
}
