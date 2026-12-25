import { SwimClient } from './swim-client';

// The page itself is static: Next.js builds it once. Everything that touches
// the database happens in the route handlers under app/api.

export default function Page() {
  return (
    <main>
      <h1>swimbot kit</h1>
      <p className="lede">
        Tell it what you swam. It logs, corrects, deletes and totals your swims in Postgres.
      </p>
      <SwimClient />
      <p className="foot">
        <a href="/api/health">/api/health</a> shows which database this deployment is talking to.
      </p>
    </main>
  );
}
