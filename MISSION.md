# Mission: a Postgres backend for a chatbot, on Neon and Vercel, learned first and then taught to graduate students

## Why
swimbot, my swim-log chatbot, runs on Vercel and keeps everything it knows in one private JSON file. That was the right first store for two swimmers. I want to learn what it takes to put Postgres behind it, using Neon through Vercel's Marketplace, and then teach the same move to graduate students who build for customers with coding agents. A coding agent will write most of their SQL and their migrations. What the students have to supply is the judgement: what the data must never do, which database a command is about to change, and how to get back from a mistake. One 60-minute class, about 30 minutes of lab, five demonstrations and one short assignment should give them that footing.

## Success looks like
- A student names the signs that a file-backed app needs a database, and reads Neon's Free plan as a budget: what resets each month, what does not, and what happens at each limit.
- A student creates a Neon database from Vercel, chooses the pooled or the direct connection for a given job, and shows which database a command is talking to and how long its first query took.
- A student reads a `CREATE TABLE` and says what each constraint refuses, and adds a required column to a table that already has rows without breaking the app that is running.
- A student writes a log that is safe to repeat and a correction that cannot half-happen, and says whose "today" a total means before the number reaches a customer.
- A student draws the line between what a model may decide and what code must decide, and defines a tool that cannot write another person's row, do its own arithmetic, or log the same swim twice.
- A student puts a change on a database branch before production sees it, and gets deleted rows back two ways: from Neon's history while the window is open, and from their own export when it is not.
- The instructor can learn the material from the site, deliver the class from the deck, run each demonstration from the kit with its recorded page as the fallback, and hand out one assignment that has a worked solution.

## Constraints
- The Vercel basics are assumed: projects, deployments, preview and production, environment variables. This module starts where they end.
- SQL backgrounds are uneven. The students are data scientists: most read `SELECT` with ease and have rarely written a table, a constraint or a migration.
- One 60-minute class with four live demonstrations, plus about 30 minutes of lab for the fifth and the start of the assignment. Setup takes about 45 minutes before class.
- Free tiers only: Vercel's Hobby plan and Neon's Free plan. Nothing in the module needs a card.
- Everything before the lab runs with no account anywhere. The kit carries a private Postgres (PGlite) and a scripted stand-in for the model, so the class does not depend on a network, a key or a quota.
- The kit is TypeScript on Next.js, as swimbot is, and stands apart from it: the module never changes the real app or touches its data. The kit's two swimmers and all their swims are invented.
- SQL is written by hand and sent with parameters, so that students can read what an agent writes for them.
- The learning site is public on GitHub Pages. The deck, the demonstration notes, the recordings and the worked solution stay in `instructor/`, out of the public repository.
- Every command and every claim is checked against official documentation and a real run before it ships. What could not be run is marked where it appears.

## Out of scope
- ORMs and query builders (Drizzle, Prisma, Kysely).
- Neon's other products: Auth, the Data API, object storage, functions.
- Paid-plan features: autoscaling settings, read replicas, a longer history window, IP allow lists.
- Performance work: indexes beyond those the constraints create, `EXPLAIN`, vacuum.
- Row-level security and real authentication. The four-digit code says who is talking; it does not keep anyone out.
- pgvector, embeddings and retrieval.
- Other Postgres hosts, and comparisons between them.
- Moving swimbot's real data. The kit can import a CSV file, and the real migration is a separate job.
