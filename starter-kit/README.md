# swimstore-kit

A small swim-log chatbot whose data lives in Postgres. It is the working example for the course
**Neon on Vercel: Postgres for a chatbot**. The app is a Next.js project that deploys to
Vercel; the database is Neon. Everything that touches the database sits behind one small interface,
so the same code runs against Neon in production and against a private Postgres on your own machine.

## Start with no account (five minutes)

You need Node.js 24 and nothing else.

```bash
npm ci                         # exactly the versions in the lock file
cp .env.example .env.local     # Windows PowerShell: Copy-Item .env.example .env.local
npm run db:migrate             # create the tables
npm run db:seed                # add the two swimmers, Ada (code 1111) and Ben (code 2222)
npm run swim -- log ada 2000  # log a swim with no model involved
npm run chat -- 1111 "I swam 1,500 meters today"
npm run dev                    # then open http://localhost:3000
```

`.env.example` points `DATABASE_URL` at `pglite:.data/swims`. [PGlite](https://pglite.dev) is real
Postgres compiled to WebAssembly: it runs inside the Node.js process and keeps its files in `.data/`.
It also sets `SWIMBOT_MODEL=scripted`, a keyless stand-in for Claude that understands a few fixed
phrasings. Neither is for production. Both let you run every command in the course before you have
an account anywhere.

> **One process at a time.** A PGlite folder cannot be shared. Stop `npm run dev` before you run a
> script, or the script stops with "already open in process …". Neon has no such limit.

## Move to Neon on Vercel

Lesson 2 walks through this. In short:

```bash
vercel link                    # connect this folder to a Vercel project
vercel install neon --help     # read the options your CLI version offers, then:
vercel install neon            # create the database and connect it to the project
vercel env pull .env.local     # the Development values: DATABASE_URL and DATABASE_URL_UNPOOLED
npm run db:migrate             # uses the direct (unpooled) connection
npm run db:seed
npm run db:ping                # which database, which Postgres, how many milliseconds
vercel deploy                  # a preview; `vercel deploy --prod` for production
```

`vercel.json` sets the build command to `npm run db:migrate && npm run build`, so every deployment
brings its own database up to date before the new code starts.

Two things to check straight away. The values in `.env.local` are the production database's own:
a script you run with them writes the rows production reads. Lesson 2 says how to choose. And a
preview deployment gets a database branch of its own only if **Preview** is ticked under **Create
database branch for deployment** (Storage, the database, Projects, Update Project Connection).
Lesson 6 explains why that box matters.

To let Claude answer instead of the stand-in, set `SWIMBOT_MODEL=claude-opus-5-6` and give the SDK
credentials. On your own machine:

```bash
ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart
```

On Vercel the function needs a key: `vercel env add ANTHROPIC_API_KEY`. Claude Opus 5.6 requires
30-day data retention on your Anthropic organisation. Any other Claude model id works too, for
example `claude-haiku-5-5`.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Run the app locally |
| `npm run check` | Type-check, run the tests, build: the gate before you push |
| `npm test` | The tests, each file against a fresh in-memory Postgres. No account, no network |
| `npm run db:migrate` | Apply the `.sql` files in `migrations/` that this database has not seen |
| `npm run db:seed` | Add the swimmers. `SEED_SWIMMERS="Ada:1111,Ben:2222"` chooses others |
| `npm run db:ping` | Time the first query and the next four, over TCP and over HTTP |
| `npm run sql -- "<statement>"` | Run one SQL statement. `--direct` uses the unpooled connection |
| `npm run swim -- <verb> ...` | Log, correct, delete, panel and weeks from the terminal |
| `npm run swim -- export swims.csv` | Write every swim to a file you keep. `import swims.csv` puts back whatever is missing |
| `npm run chat -- <code> "<message>"` | One turn of conversation from the terminal |

`db:migrate`, `db:seed`, `db:ping` and `sql` print the endpoint they are about to use (for example
`ep-cool-rain-123456 (pooled connection)`) and never the connection string. Before a `swim` or
`chat` command, `npm run db:ping` tells you where you are pointed. A variable set in the shell wins
over `.env.local`, which is how you aim one command at another branch:

```bash
DATABASE_URL="postgresql://..." npm run swim -- panel ada
```

Migrations are the exception that needs care. `db:migrate` and `sql -- --direct` use
`DATABASE_URL_UNPOOLED`, and `.env.local` still holds production's. So set both for that command,
to the same database:

```bash
DATABASE_URL="$BRANCH" DATABASE_URL_UNPOOLED="$BRANCH" npm run db:migrate
```

If the two name different databases, the kit refuses to migrate and says which is which.

## Where things are

```
migrations/             the schema, as numbered SQL files that are never edited after they ship
lib/db.ts               the seam: query, exec, transaction. Nothing above it knows which database
lib/db-postgres.ts      Neon, through node-postgres and a connection pool
lib/db-pglite.ts        PGlite, for your machine and the tests
lib/connect.ts          chooses between them from DATABASE_URL, once per function instance
lib/migrate.ts          applies each migration in its own transaction and records it
lib/dates.ts            "today" in the swimmers' time zone, worked out in code
lib/store.ts            the four verbs (log, correct, delete, query) as SQL
lib/tools.ts            the four tools the model may call, and the checks on what it sends
lib/chat.ts             the loop: model asks for a tool, code runs it, model answers
lib/scripted-model.ts   the keyless stand-in
app/api/                health, chat, panel, export
scripts/                the commands in the table above
tests/                  what must stay true
assignments/            the assignment brief and rubric
```

## Five rules the code keeps

1. **The model never writes SQL.** It chooses one of four tools and fills in arguments. Code checks
   them, and every value reaches Postgres as a parameter (`$1`, `$2`), never inside the SQL text.
2. **The model never says whose swims these are.** The swimmer comes from the four-digit code on the
   request. No tool has a swimmer argument.
3. **The rules live in the table.** Yards must be between 1 and 30,000, a swim needs a real swimmer,
   and a request id can be used once. A bug in the code cannot talk the database out of them.
4. **"Today" is decided in code.** The database keeps UTC, and a function's time zone is not
   yours to set. The swimmers live in New York.
5. **A repeated request changes nothing.** The browser sends an id with each message and the same id
   on a retry; the database refuses the second copy.

## When something goes wrong

| You see | It means |
| --- | --- |
| `DATABASE_URL is not set` | No `.env.local`. Copy `.env.example`, or run `vercel env pull .env.local` |
| `already open in process …` | PGlite is open elsewhere. Stop `npm run dev` first |
| `PGlite failed to initialize properly` | The `.data` folder is damaged. Delete it, then migrate and seed again |
| `relation "swims" does not exist` | This database has not been migrated: `npm run db:migrate` |
| `DATABASE_URL names … and DATABASE_URL_UNPOOLED names …` | The two strings point at different databases, and migrations use the second. Nothing was run. Set both to the database you mean, for that one command |
| `[SENSITIVE]` inside `.env.local` | Those are Production or Preview values, which cannot be read back. Connect the database to Development as well, then `vercel env pull .env.local` |
| A first query that takes about a second | The database was asleep. Neon's Free plan suspends it after five idle minutes |
| `No swimmer has that code` | Seed the database: `npm run db:seed` |
