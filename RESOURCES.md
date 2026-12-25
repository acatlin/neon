# Neon on Vercel: Resources

The curated sources for this module. Lessons, demonstrations and the deck draw their claims from here and from the verified fact sheets in `instructor/research/`, not from memory. The public version, with the same note on every entry, is `resources.html`; this file is the working list for whoever extends the module. Every page was opened and read on 24 December 2026.

Almost all of it is vendor documentation: Neon documents Neon, Vercel documents Vercel and Anthropic documents Claude. Each is the best record of what its product does today, and none will say when you would be better off without it. The PostgreSQL manual is the exception: it is the project's own reference and describes the database, not anyone's service.

## Knowledge

### If you only have an hour

- [Neon, What are the limits and quotas for Neon's Free plan?](https://neon.com/faqs/free-plan-limits-and-quotas)
  The numbers behind lesson 1, on one page: 100 CU-hours, 1 GB, 10 branches, 5 idle minutes, 6 hours of history. It also says what happens when you reach each limit, and ends the list with “None of these limits delete your data.” (Start here · Docs · Neon, updated 7 December 2026 · free · vendor documentation for its own plan)
- [Neon, Connecting with the Vercel-Managed Integration](https://neon.com/docs/guides/vercel-managed-integration)
  The page behind lesson 2: what installing creates, which variables it sets, what the Sensitive switch does, and the one tick box that decides whether previews get a database branch of their own. Read the part on preview branching twice. (Start here · Docs · Neon, updated 23 December 2026 · free · vendor documentation)
- [PostgreSQL manual, Constraints](https://www.postgresql.org/docs/current/ddl-constraints.html)
  Check, not-null, unique, primary key and foreign key. Every rule in the kit's two tables is one of these five. Read it beside lesson 3. (Start here · Docs · PostgreSQL Global Development Group · free · the project's own manual)
- [node-postgres, Queries](https://node-postgres.com/features/queries)
  How a value travels beside the query text as `$1`, and the warning that explains why: “you will want to avoid string concatenating parameters into the query text directly.” It is the habit behind every statement in the store, which lesson 4 reads, and the one that keeps a model's words out of your SQL. (Start here · Docs · node-postgres.com · free · the library's own documentation)
- [Claude Docs, How tool use works](https://platform.claude.com/docs/en/agents-and-tools/tool-use/how-tool-use-works)
  The contract in a paragraph: “The model never runs anything on its own.” It also describes the loop that the kit's `lib/chat.ts` follows, which runs tools only while the stop reason is `tool_use`. Read it before lesson 5. (Start here · Docs · Anthropic · free · vendor documentation for its own product)
- [Neon, Branching](https://neon.com/docs/introduction/branching)
  What a branch is, “a copy-on-write clone of your data”, what making one costs its parent, and a caution about identity columns that matters as soon as you compare two branches. Read it with lesson 6. (Start here · Docs · Neon, updated 19 December 2026 · free · vendor documentation)

### Neon: the plan, the compute and the names

- [Neon, Scale to Zero](https://neon.com/docs/introduction/scale-to-zero)
  Two claims to hold Neon to: an idle database “automatically scales to zero after 5 minutes”, and on the next query it “reactivates automatically within a few hundred milliseconds.” Our own first query after a sleep took more than a second over the public internet, so measure yours. (Docs · Neon, updated 19 December 2026 · free · vendor documentation; the timing is the vendor's own figure)
- [Neon, Benchmarking latency in Neon's serverless Postgres](https://neon.com/docs/guides/benchmarking-latency)
  Separates a cold query from a warm one and puts a figure on the cold one: “several hundred milliseconds of latency”. Open it before you time anything, so that you know which of the two you are timing. (Docs · Neon · free · vendor documentation)
- [Neon, Configuring Scale to Zero for Neon computes](https://neon.com/docs/guides/scale-to-zero-guide)
  The setting behind the behaviour: 300 seconds by default, 60 at the least, a week at the most. On the Free plan it is fixed, so this page is for the day you pay. (Docs · Neon · free · vendor documentation; the options it describes belong to paid plans)
- [Neon, The Neon object model](https://neon.com/docs/concepts/the-object-model)
  The nesting from the top: organisation, project, branch, and on each branch a compute, databases and roles. Open it when the Vercel dashboard and the Neon Console seem to disagree about what a database is. (Docs · Neon · free · vendor documentation)
- [Neon, Postgres version support](https://neon.com/docs/postgresql/postgres-version-policy)
  Which versions Neon runs and which one a new project gets: 18 on the day we read it. Look here whenever the PostgreSQL manual describes something your database does not have. (Docs · Neon · free · vendor documentation)
- [Neon, the documentation index for agents](https://neon.com/docs/llms.txt)
  A plain-text list of every documentation page, written for coding agents to read. Add `.md` to the address of a documentation page and you get that page as Markdown, which is how Neon's pages were read for this module. (Docs · Neon · free · vendor documentation)
- [Neon, Claimable Neon](https://neon.com/docs/reference/claimable-neon)
  A Postgres 18 database with no account, which expires after 72 hours unless someone claims it. The Neon recordings on this site were made on one. It could not branch or restore before it was claimed, so it is for trying a connection, not for lesson 6. (Docs · Neon, updated 10 December 2026 · free · vendor documentation)

### Connecting from Vercel

- [Neon, Integrating Neon with Vercel](https://neon.com/docs/guides/vercel-overview)
  The three ways to join the two, side by side: Vercel-Managed, Neon-Managed and manual. They differ in who bills you and in who deletes a preview branch. This module uses the first; read the table before you inherit a project that uses another. (Docs · Neon, updated 8 December 2026 · free · vendor documentation)
- [Vercel, Storage on Vercel Marketplace](https://vercel.com/docs/marketplace-storage)
  Vercel's account of the same step. It says in one sentence what `vercel install neon` does: it “installs the integration if it isn't already on your team, provisions the resource, connects it to the currently linked project, and runs vercel env pull to sync credentials into .env.local.” The page and the CLI spell the plan option differently, so trust `vercel install neon --help`. (Docs · Vercel, updated 16 December 2026 · free · vendor documentation for its own marketplace)
- [Vercel, vercel env](https://vercel.com/docs/cli/env)
  The reference for `vercel env pull`. It explains the placeholder you may find in `.env.local` when a value cannot be sent back: “If there's no local value, it writes a placeholder for you to replace.” (Docs · Vercel · free · vendor documentation)
- [Neon, Connect from Vercel with OIDC tokens](https://neon.com/docs/guides/vercel-oidc)
  Read one section, on environment variables. It is where Neon says that a pull returns `[SENSITIVE]` for Production and Preview, and real values for Development. The rest describes a way to sign in without a password, which this module does not use. (Docs · Neon · free · vendor documentation; the feature itself is in beta)
- [Neon, Connection pooling](https://neon.com/docs/connect/connection-pooling)
  The page to keep open during lesson 2: which string is pooled, what PgBouncer's transaction mode will not do, and the table of `max_connections` by compute size. Come back to it when an error mentions reserved connection slots. (Docs · Neon · free · vendor documentation)
- [Neon, Connecting to Neon from Vercel](https://neon.com/docs/guides/vercel-connection-methods)
  Neon's recommendation for functions on Fluid compute: an ordinary TCP connection with node-postgres, and a pool. It counts the round trips each method needs before a first result, and adds its own caution: “measure your own app before you choose.” (Docs · Neon, updated 18 November 2026 · free · vendor documentation; the timings are from the vendor's own test)
- [Neon, Choosing your connection method](https://neon.com/docs/connect/choose-connection)
  A decision table by platform. It also advises against a pool in your code on top of a pooled string. Neon's guide for Vercel pairs the two anyway, with a small pool, and so does the kit: two pages from one vendor that you have to reconcile yourself. (Docs · Neon, updated 6 November 2026 · free · vendor documentation)
- [Vercel, @vercel/functions API Reference (Node.js)](https://vercel.com/docs/functions/functions-api-reference/vercel-functions-package)
  Where `attachDatabasePool` is documented, with four pieces of advice that the kit's `lib/connect.ts` follows: make the pool outside the request handler, attach it, release every client in a `finally` block, and keep the pool small. (Docs · Vercel, updated 16 December 2026 · free · vendor documentation)
- [Vercel, Fluid compute](https://vercel.com/docs/fluid-compute)
  Why one function instance can serve several requests at once, which is what makes a pool worth having. It is on by default for new projects. (Docs · Vercel · free · vendor documentation for its own product)
- [Neon, Neon serverless driver](https://neon.com/docs/serverless/serverless-driver)
  The other driver, which can send each query as a web request instead of holding a connection open. The kit uses it in one command, `npm run db:ping`, to time it beside node-postgres. Read it if you deploy somewhere without Fluid compute. (Docs · Neon, updated 2 December 2026 · free · vendor documentation for its own driver)
- [Neon, Security checklist](https://neon.com/docs/security/security-checklist)
  One line of it changed the kit: “encryption alone doesn't verify the server.” It is why the kit asks for `sslmode=verify-full` whatever the connection string says. (Docs · Neon · free · vendor documentation)
- [Neon, Connect a Node.js application to Neon](https://neon.com/docs/guides/node)
  Explains the long `SECURITY WARNING` that current versions of node-postgres print for `sslmode=require`, and the one-word change that ends it. The guide for Next.js carries the same note. (Docs · Neon · free · vendor documentation)

### Schema and migrations

- [PostgreSQL manual, Identity Columns](https://www.postgresql.org/docs/current/ddl-identity-columns.html)
  What `GENERATED ALWAYS AS IDENTITY` means, and how `ALWAYS` differs from `BY DEFAULT`: it “provides some more protection against accidentally inserting an explicit value.” (Docs · PostgreSQL Global Development Group · free · the project's own manual)
- [PostgreSQL manual, Sequence Manipulation Functions](https://www.postgresql.org/docs/current/functions-sequence.html)
  Why ids have gaps, from the people who built them: a number taken by a transaction that later fails “is not reclaimed for re-use”. It settles any argument about counting rows by their ids. (Docs · PostgreSQL Global Development Group · free · the project's own manual)
- [PostgreSQL manual, Transactions](https://www.postgresql.org/docs/current/tutorial-transactions.html)
  The tutorial's account, with the sentence to remember: “The essential point of a transaction is that it bundles multiple steps into a single, all-or-nothing operation.” Correcting a day in the kit is exactly that: a delete and an insert that succeed or fail together. (Docs · PostgreSQL Global Development Group · free · the project's own manual)
- [PostgreSQL manual, ALTER TABLE](https://www.postgresql.org/docs/current/sql-altertable.html)
  The reference for changing a table that already holds rows. The kit's second migration adds a column in three steps: empty, then filled, then `NOT NULL`. This page says what adding a column with a default does to the rows already there. (Docs · PostgreSQL Global Development Group · free · the project's own manual)
- [PostgreSQL manual, Explicit Locking](https://www.postgresql.org/docs/current/explicit-locking.html)
  Read the part on advisory locks, so called “because the system does not enforce their use”. The kit's migrator takes the transaction-level kind, so that two builds cannot migrate one database at the same moment. (Docs · PostgreSQL Global Development Group · free · the project's own manual)
- [PostgreSQL manual, Numeric Types](https://www.postgresql.org/docs/current/datatype-numeric.html)
  The rules for a number that does not fit its column. We saw `1500.5` yards go into an `integer` column and come out as `1501`. That is our observation and not a quotation from this page, which is where to check what your own types will do. (Docs · PostgreSQL Global Development Group · free · the project's own manual)
- [Vercel, Configuring a Build](https://vercel.com/docs/builds/configure-a-build)
  How Vercel decides what to run when it builds, and the rule the kit relies on to migrate first: “The buildCommand property in vercel.json or vercel.ts takes precedence over the dashboard setting for deployments from that commit.” (Docs · Vercel · free · vendor documentation)

### Queries

- [node-postgres, Data Types](https://node-postgres.com/features/types)
  Why a `date` comes back as a JavaScript `Date` in the machine's own time zone, and the way round it that the store uses: cast the column to text in the SQL. (Docs · node-postgres.com · free · the library's own documentation)
- [node-postgres, Transactions](https://node-postgres.com/features/transactions)
  Two sentences carry the page: “You must use the same client instance for all statements within a transaction.” and “Do not use transactions with the pool.query method.” The kit's `lib/db-postgres.ts` checks one client out for that reason. (Docs · node-postgres.com · free · the library's own documentation)
- [node-postgres, Pooling](https://node-postgres.com/features/pooling)
  What a pool is for, and the one mistake that empties it: “If you don't release the client your application will leak them”. (Docs · node-postgres.com · free · the library's own documentation)
- [PostgreSQL manual, INSERT](https://www.postgresql.org/docs/current/sql-insert.html)
  The reference for `ON CONFLICT`. The current page also describes `ON CONFLICT DO SELECT`, which the page for version 18 does not have. Neon gave us 18, so the kit follows a refused insert with a second `SELECT`. Read the manual for the version you run. (Docs · PostgreSQL Global Development Group · free · the project's own manual, in two versions)
- [PostgreSQL manual, Value Expressions](https://www.postgresql.org/docs/current/sql-expressions.html)
  The grammar of an aggregate call, including the two clauses the panel is built from: `FILTER`, and `DISTINCT` inside the brackets. (Docs · PostgreSQL Global Development Group · free · the project's own manual)
- [PostgreSQL manual, Aggregate Functions](https://www.postgresql.org/docs/current/functions-aggregate.html)
  The list, with the type each one returns. `count` returns a `bigint`, which node-postgres hands to JavaScript as a string until you cast it. (Docs · PostgreSQL Global Development Group · free · the project's own manual)
- [PostgreSQL manual, Date/Time Types](https://www.postgresql.org/docs/current/datatype-datetime.html)
  `date` beside `timestamp with time zone`, and the sentence that explains the second: “All timezone-aware dates and times are stored internally in UTC.” (Docs · PostgreSQL Global Development Group · free · the project's own manual)
- [PostgreSQL manual, Date/Time Functions and Operators](https://www.postgresql.org/docs/current/functions-datetime.html)
  `date_trunc`, and under `EXTRACT` the definition that the week-by-week view depends on: “ISO weeks start on Mondays”. (Docs · PostgreSQL Global Development Group · free · the project's own manual)
- [PostgreSQL manual, Set Returning Functions](https://www.postgresql.org/docs/current/functions-srf.html)
  `generate_series`: “Generates a series of values from start to stop, with a step size of step.” It is how a query can return a row for a week in which nothing happened. (Docs · PostgreSQL Global Development Group · free · the project's own manual)

### The chatbot's tools

- [Claude Docs, Strict tool use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/strict-tool-use)
  What `strict: true` promises about the arguments a tool receives, and the warning that goes with it: “Run the tool calls in a response only if the stream ends with message_stop and the stop reason is tool_use.” (Docs · Anthropic · free · vendor documentation for its own product)
- [Claude Docs, Handle tool calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls)
  How to send a result back, and what to do when the tool failed: mark it with `is_error`, “include what went wrong and what Claude should try next”, and “limit how many retries your loop allows.” It also tells you to treat whatever a tool returns as untrusted. (Docs · Anthropic · free · vendor documentation for its own product)
- [Claude Docs, Define tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools)
  “Provide extremely detailed descriptions. This is by far the most important factor in tool performance.” Hold the four descriptions in the kit's `lib/tools.ts` up against that advice. (Docs · Anthropic · free · vendor documentation for its own product)
- [Claude Docs, Pricing](https://platform.claude.com/docs/en/about-claude/pricing)
  Prices change, so check this page before you quote one. No call to Claude was made for this module: the replies in the recordings come from the kit's scripted model, and no figure on these pages comes from a bill. (Docs · Anthropic · free · the vendor's own price list)

### Branches, limits and recovery

- [Neon, Instant restore](https://neon.com/docs/postgres/backup-restore/branch-restore)
  What a restore does to a branch, with the vendor's own emphasis: “a complete overwrite of the database timeline, not a merge or refresh.” Also the name of the backup branch it leaves behind, and what happens to connections that are open at the time. (Docs · Neon, updated 22 December 2026 · free · vendor documentation)
- [Neon, Managing Vercel preview branch cleanup](https://neon.com/docs/guides/vercel-branch-cleanup)
  When preview branches are deleted, and why on a small project they may never be: “a project with fewer than about 20 preview deployments may never auto-delete any preview branch”. With 10 branches to a project, that matters. The page gives a GitHub Action that deletes the branch when its pull request closes. (Docs · Neon, updated 18 November 2026 · free · vendor documentation)
- [Neon, Manage computes](https://neon.com/docs/manage/computes)
  The limit on computes that are active at the same moment, and the error you see when preview branches take you over it. Computes on the default branch do not count. (Docs · Neon · free · vendor documentation)
- [Neon, Neon CLI command: branches](https://neon.com/docs/cli/branches)
  Every branch command with its options: list, create, reset, restore, delete. Its neighbour, connection-string, prints the string for a branch. On a Vercel-managed project the CLI needs an API key, because `neon login` does not work there. (Docs · Neon · free · vendor documentation; the commands were read, not run, for this site)
- [Neon, Manage API Keys](https://neon.com/docs/manage/api-keys)
  Where to make the key the CLI needs, and a warning to act on at once: “Each key's secret is shown only once at creation”. (Docs · Neon · free · vendor documentation)

### On your own machine

- [PGlite](https://pglite.dev)
  Postgres compiled to WebAssembly, which is what the kit runs when `DATABASE_URL` begins `pglite:`. It is why every command and every test works before you have an account anywhere. One process at a time, and never on Vercel. (Code · pglite.dev · free · the project's own site)
- [The swimstore kit](starter-kit/)
  The working example behind every lesson: the app, the store, the migrations, the tests and the assignment brief. Its README lists the commands and five rules the code keeps. Start at Setup. (Code · this module · free · written for the course; the swimmers and their swims are invented)

## Wisdom (Communities)

None listed. The module is one class long, and the students learn from their own database, the demonstrations and the AI tutor prompts; no community was vetted for it. Add one only after reading its recent threads for the quality of the answers.

## Gaps

- **Nothing that needs an account was run.** `vercel link`, `vercel install neon`, `vercel env pull`, a deployment, the build command on Vercel, preview branching, and `neon branches create`, `reset` and `restore` are quoted from the documentation and from each CLI's own help (Vercel CLI 62.2.0, Neon CLI 9.23.0). The recordings used a Claimable Neon database, which cannot branch or restore before it is claimed. Run them once on a real project before teaching from the pages: `instructor/demo/account-run-through.md` is the list.
- **No request to Claude was made.** The tool loop was recorded with the kit's scripted stand-in. The request the kit sends type-checks against the SDK, and its shape follows Anthropic's pages; the first live turn is still untested.
- **The timings are one evening's samples**, measured over the public internet and not from a Vercel function. The lessons give them as a shape and have students measure their own with `npm run db:ping` and `/api/health`.
- **A restore when the project is already at 10 branches.** Neon keeps the replaced state as a backup branch, which counts towards the limit. The pages read do not say what happens when there is no room for it.
- **Preview branch clean-up on a small project.** Neon's page says a project with fewer than about 20 preview deployments may never delete a preview branch by itself. That was read, not observed.
- **`max_connections` answered 450** on the database used for the recordings, the figure Neon's table gives for 1 CU. The lessons teach `SHOW max_connections` instead of a fixed number.
- **Two Postgres versions.** Neon gives a new database version 18 (the recordings ran on 18.7). PGlite 0.6.4, which the kit's tests use, reports 19.0, and the PostgreSQL manual's `current` links described 19 on the day they were read. A statement that passes locally can fail on Neon if it uses something new in 19, such as `ON CONFLICT DO SELECT`.
- **The product's name is moving.** Neon's documentation now introduces it as "Lakebase Postgres on Neon, from Databricks". The service, the CLI and the addresses still say Neon, and so does this module. Re-read the names before each run of the course.
- **Prices and limits change without notice.** The Free plan page is dated 7 December 2026 and the Claude prices 10 December 2026. Check both before quoting a figure to a customer.
