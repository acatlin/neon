import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    // The same "@/..." shortcut that tsconfig.json gives the app.
    alias: { '@': import.meta.dirname },
  },
  test: {
    include: ['tests/**/*.test.ts'],
    // Each test file starts its own in-memory Postgres, which takes a moment.
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
