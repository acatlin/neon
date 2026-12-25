# Notes

Working notes for whoever teaches from, or extends, this workspace. See `MISSION.md` for the why. Facts verified against sources live in `instructor/research/` (not published); decisions and conventions live here.

## Who the learners are

- First, the instructor, who knows Vercel and wants Postgres behind their own chatbot.
- Then graduate students, mostly data scientists, who build for customers with coding agents. They know the Vercel basics: projects, deployments, previews and environment variables.
- Their SQL is uneven in a particular way. Most read `SELECT` with ease and think in dataframes. Few have written a table, a constraint or a migration, and fewer have had to get data back.
- An agent will write most of their SQL. The module therefore teaches what to ask for and what to check, more than what to type.

## Decisions made during the build, for the instructor to confirm (24 December 2026)

The module was built from a one-line request. The instructor then asked for it to be published: a public repository, named `neon` after the working folder (the name was not theirs), with the site built to GitHub Pages from `main` by Actions. The calls below were made without the instructor, and the review checklist asks about each.

- **A kit beside the real app.** `starter-kit/` is `swimstore-kit`, written for the module. The real swimbot was read to learn its vocabulary and was not changed.
- **Invented swimmers.** The kit, the recordings and every page use Ada (code 1111) and Ben (code 2222). The real swimmers do not appear anywhere.
- **Vercel-Managed integration.** Of Neon's three ways to join Vercel, the module teaches the one that starts from the Vercel account the students already have.
- **node-postgres and a small pool**, not Neon's serverless driver, because that is Neon's own advice for functions on Fluid compute. The driver appears once, in `npm run db:ping`, so that students can time the two side by side.
- **SQL by hand, sent with parameters.** No ORM: the students have to be able to read what an agent writes.
- **A private Postgres and a stand-in model.** `DATABASE_URL=pglite:.data/swims` runs PGlite, and `SWIMBOT_MODEL=scripted` runs a small program that answers a few fixed phrasings in the shape the API returns. Together they let the whole module run with no account.
- **Claude Opus 5.6 when the variable is unset.** It needs 30-day data retention on the Anthropic organisation, and the kit turns on server-side fallbacks for it. `claude-haiku-5-5`, or any other model id, is a one-line change in the environment.
- **Next.js pinned to 16.4.6.** Versions 16.0.0 to 16.4.4 carry published advisories. The kit's CI job runs `npm audit`.
- **One assignment, pool length**, about 90 minutes and 100 marks.

## Teaching decisions

- **One argument.** The model asks, your code writes, the table refuses what is wrong, and a branch lets you try it first. Every lesson, the deck, the demonstrations and the assignment come back to it.
- **Three fences.** The tool's schema fixes the shape of what the model sends, the code checks its sense, and the table's constraints catch whatever is left, from any caller at all. Lessons 3 and 5 are the same idea from the two ends.
- **Know which database you are talking to.** With two connection strings, several branches and a private Postgres, the commonest mistake is the right command against the wrong database. The kit's `db:migrate`, `db:seed`, `db:ping` and `sql` print their target first, and never the connection string.
- **Recorded, not typed.** Every line in a transcript on the site comes from a recording in `instructor/research/live/`. Two things are changed: npm's banner lines are left out, and the endpoint's name becomes `ep-example-123456`. `node instructor/tools/check-transcripts.ts` fails if a page shows a line that no recording holds.
- **Say what was not run.** Nothing that needs a Vercel or Neon account, and no request to Claude, was run for the site. Those steps are quoted from the documentation and marked where they appear. `RESOURCES.md` lists the gaps.
- **The evening recording is a lesson.** The Neon runs were made at 8:38 pm in New York, when the database's `CURRENT_DATE` was already the next day. Lesson 4 and demonstration 3 are built on that.
- **Separate problems.** The demonstrations use the swim log. The assignment adds pool length, which no lesson or demonstration works through: a test bans its column name from those pages. Each lesson's exercise and each tutor has an invented case of its own (the list is below), so that watching one never gives away another.
- **The tutors do not do the assignment.** Each prompt tells the tutor to refuse the course's swim log and anything pasted from the kit.

## Conventions

- Same design system as `gt_issues`, `scenario_design` and `pm_designthinking`: `assets/css/course.css`, with this module's block at the end (the five parts of the path from a request to a row: function, pooler, compute, storage, branch). No inline `<style>` and no `style=""`.
- Interactive pieces are TypeScript in `src/`, bundled to `assets/js/course.js`. Storage keys start `nov:`.
- British spelling in running text. SQL, commands, quoted documentation and the kit's own names keep theirs: the tool's unit is `meters`.
- Commands are written for bash, which on Windows means Git Bash. PowerShell differences are given only where they bite.
- Glossary terms (`reference/glossary.html`, fifty of them) are used with one meaning everywhere.
- Lessons: `lessons/000N-dash-case.html`, six of them (a test enforces the count). Demonstrations: `demos/000N-dash-case.html`, five.
- Pages do not say where the recordings were physically made. "At 8:38 pm in New York" stays, because it is the swimmers' time zone and the point of the lesson.
- Transcripts: `<div class="transcript">` holds a `p.transcript-label` and a `<pre><code>`. Typed lines are wrapped in `<span class="cmd">`, and runs of `console.table` lines in `<span class="tbl">`, so that commands stand out and tables scroll instead of wrapping. A transcript whose table is wider than 84 characters gets the class `broad` and uses the margin on a wide screen. `instructor/tools/cmdspan.py` adds all three and can be run again at any time.
- Inline code that is one token with a hyphen or a slash gets `class="nb"` so that it does not break across lines (`instructor/tools/nb.py`).
- A command too long for the column is split with a bash backslash, never left to wrap in the middle of a flag.

## What the build taught, and where it went

The full list, with the recordings, is `instructor/research/02-live-test-log.md`.

- **"Today" was already tomorrow in UTC.** The kit works out the swim day in code, in the swimmers' zone. Lesson 4, demonstration 3.
- **Drivers disagree about types.** node-postgres returns `bigint`, `count(*)` and `sum()` as strings and a `date` as a JavaScript `Date` at local midnight; PGlite returns numbers and UTC midnight. The store casts in SQL. Lesson 4.
- **A fraction is rounded, not refused.** 1500.5 yards went into an integer column as 1501. The whole-number rule lives in code. Lesson 3.
- **Identity values have gaps.** Refused inserts used up ids, and an import after a delete gave the same swims new ids. The request id, not the row id, says whether a swim is already there. Lessons 3 and 6.
- **Two processes on one PGlite folder damage it.** The kit takes a lock file and refuses the second process with a sentence that says what to do.
- **One variable aimed at a branch left the migration aimed at production.** Migrations use `DATABASE_URL_UNPOOLED`, and `.env.local` still held production's. The kit now refuses to migrate when the two strings name different databases, and the pages say to set both. Lessons 2 and 6, the assignment.
- **An export through `npm run` and a redirect is not a CSV file**, because npm's banner goes into it. `npm run swim -- export <file>` writes the file itself. The first recorder hid this by running the scripts directly, which is why `instructor/tools/record.sh` runs each command exactly as typed.

## The invented cases, page by page

- Lessons: a climbing gym's route log (1), a bakery's order app (2), a neighbourhood tool library (3), a food bank in Honolulu (4), a five-a-side league (5), a pottery studio's kiln bookings (6).
- Tutors: the Marlow Road Tool Library (why a database), Quay Street Cycle Hire (connecting), a seed library, a laundry room or an allotment society (schema, the student chooses), the Brook Street Community Fridge (queries), Harbour Lane Bakery (tools), Kestrel Youth Orchestra (branches).
- Two kinds of organisation appear twice, a bakery and a tool library, with different problems each time. Choose a new kind for a new page.

## The deck

`instructor/deck/build-deck.cjs` builds `Neon-on-Vercel.pptx`: 22 slides in the instructor's deck style, with notes timed to the minute and the run of show in `instructor/deck/outline.md`. Rebuild with `node build-deck.cjs`; render with `tools/render-preview.ps1` to check the layout.
