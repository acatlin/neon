import path from 'node:path';
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  // This folder is the whole project, even when it sits inside another repository.
  turbopack: { root: path.resolve(__dirname) },
  // PGlite is Postgres compiled to WebAssembly, for practice on your own
  // machine. Let Node.js load it from node_modules instead of bundling it...
  serverExternalPackages: ['@electric-sql/pglite'],
  // ...and keep its 21 MB out of the functions Vercel deploys, which only ever talk to Neon.
  outputFileTracingExcludes: {
    '/*': ['node_modules/@electric-sql/pglite/**/*'],
  },
};

export default nextConfig;
