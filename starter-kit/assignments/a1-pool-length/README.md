# Assignment 1: pool length

**Time:** about 90 minutes. **Hand in:** a pull request, or a zip of the changed files, plus the two
short documents named below. **Marks:** 100, against [RUBRIC.md](RUBRIC.md).

## The request

The customer writes:

> Ben counts lengths, not yards. Ben swims in a 50-yard pool and I swim in a 25-yard pool. When
> either of us says "80 lengths", the log should hold the right number of yards.

Today the kit refuses:

```text
$ npm run chat -- 1111 "I swam 80 lengths today"
Ada > I swam 80 lengths today
  tool log_swim {"date":"2026-12-24","amount":80,"unit":"lengths","raw_phrase":"80 lengths"}  -> error
swimbot (scripted) > I could not do that: unit must be one of: yards, meters.
```

When you have finished, the same command logs 2,000 yards for Ada, and it logs 4,000 yards for a
swimmer whose pool is 50 yards long.

## What to build

1. **A migration.** Add `migrations/0003_pool_length.sql`. It gives every swimmer a pool length in
   yards. Existing swimmers must end up with 25. A pool length of zero, or of a mile, must be
   impossible to store. Do not edit `0001` or `0002`: they have already run on other databases.
2. **The conversion.** Add `lengths` to the units the tools accept. Yards are the number of lengths
   multiplied by the pool length of **the swimmer who is talking**, read from the database. The
   model is never asked how long the pool is. The swimmer's own words still go in `raw_phrase`.
3. **Tests.** Add at least three tests that pass with `npm test`: the default pool, a pool of
   another length, and a pool length the table refuses.
4. **A branch first.** Apply your migration to a database branch before production sees it, and
   keep the evidence. Paste into `assignments/a1-pool-length/EVIDENCE.md` the output of

   ```bash
   npm run sql -- "SELECT name FROM schema_migrations ORDER BY name"
   ```

   run once against the branch (three rows) and once against production (two rows). Each output
   begins with the endpoint it ran against, which is how a reader can tell them apart. Lesson 6
   shows two ways to get a branch: push a Git branch and let the Vercel integration create
   `preview/<your-branch>`, or create one with the Neon CLI. To aim a command at the branch, set
   both `DATABASE_URL` and `DATABASE_URL_UNPOOLED` to its connection string for that one command.
   The kit refuses to migrate when the two name different databases.

   No Neon account yet? Use two local databases instead, `pglite:.data/branch` and
   `pglite:.data/production`, and say so in the evidence file. This earns at most half of the marks
   for this part, because a local folder is not a branch: it does not start with production's rows.
5. **A note to the customer.** In `assignments/a1-pool-length/NOTE.md`, five to eight sentences in
   plain words: what changed, how they set Ben's pool to 50 yards, what could go wrong, and how
   you would undo the change if it did.

## Rules

- `npm run check` must pass.
- The pool length belongs to the swimmer and lives in the table. It is not a tool argument, not an
  environment variable, and not a constant in the code.
- Use your coding agent if you like. You are marked on what you hand in and on whether you can
  explain it, so read every line it writes.

## Hints

- `ALTER TABLE ... ADD COLUMN ... NOT NULL DEFAULT ...` fills existing rows in the same statement.
- The store already looks the swimmer up by code. That query is the natural place to read one more
  column.
- To try a 50-yard pool by hand:
  `npm run sql -- "UPDATE swimmers SET pool_length_yards = 50 WHERE name = 'Ben'"`
