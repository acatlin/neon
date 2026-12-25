# Neon on Vercel: Postgres for a chatbot

A short module for graduate students who build for customers with coding agents. It takes swimbot, a swim-log chatbot that runs on Vercel and keeps its data in one JSON file, and gives it a Postgres backend on Neon: a schema that refuses bad rows, numbered migrations, four verbs written as SQL, tools a model may call, a database branch for each preview, and a way to get data back. It has six short lessons, five demonstrations with recorded runs, one assignment, tutoring prompts, a glossary, a cheat sheet and an annotated list of sources.

**The site:** not published yet. The workflow in `.github/workflows/ci.yml` publishes it to GitHub Pages from `main` once the checks pass. Put the address here after the first deployment.

The module's argument, in one line: the model asks, your code writes, the table refuses what is wrong, and a branch lets you try it first.

## What is here

| Path | What it is |
| --- | --- |
| `index.html` | Home page: the plan for before, during and after class |
| `setup.html` | Download the kit, install it, pass its checks and log a first swim, with no account anywhere |
| `lessons/` | Six lessons: why Postgres and what Neon's Free plan gives; connecting from Vercel; schema and migrations; the four verbs in SQL; the tools the model calls; branches, limits and recovery. Each states its win, cites its sources and ends with a quiz |
| `demos/` | Five demonstrations, each with its steps and a recorded run: provision and first query (the lab); migrate, seed and a refused row; the four verbs from the terminal; a sentence becomes a row; break it and get it back |
| `assignments.html` | One assignment, pool length, with its rubric |
| `starter-kit/` | `swimstore-kit`, a small Next.js app in TypeScript: the store, the migrations, the tools, the tests and the assignment brief. Students download it as `swimstore-kit.zip` from the setup page |
| `tutor.html` | Six prompts that turn an AI assistant into a tutor for one concept at a time |
| `resources.html` | The sources behind the module, with a note on how far to trust each |
| `reference/` | A glossary of fifty terms and a one-page cheat sheet |
| `assets/`, `src/` | One shared stylesheet, and the TypeScript behind the quizzes, exercises and prompt builders |
| `scripts/`, `tests/` | The build, the local server, the link checkers, and the tests that hold the site and the kit in place |
| `MISSION.md`, `RESOURCES.md`, `NOTES.md`, `learning-records/` | The teaching workspace: why the module exists, its sources, and the decisions behind it |

Worked solutions, the lecture deck, the demonstration notes and the recordings behind every transcript are in `instructor/`, which Git ignores. They are not in this repository.

## For students

Start at the site's setup page. The kit runs on your own machine before you have an account anywhere: it carries a private Postgres (PGlite) and a scripted stand-in for the model, so every command in the lessons works in class, on a train and in a test. The lab then moves the same app onto a real Neon database through your own Vercel account, on the Hobby plan and Neon's Free plan.

The kit needs Node.js 24. The lab also needs a Vercel account, the Vercel CLI and a GitHub repository. Hearing Claude answer instead of the stand-in is optional and needs Anthropic credentials.

## Building and testing

Needs Node 24 or later.

```sh
npm ci
npm run check        # type-check, build, unit and content tests, HTML validation, internal links
npm run serve        # the built site at http://localhost:4173
npm run check:links  # every external link (slow; also runs weekly in Actions)

npm --prefix starter-kit ci
npm run check:kit    # the kit's own gate: type-check, 54 tests on an in-memory Postgres, build
```

The pages are plain HTML and also open straight from disk once `npm run build` has produced `assets/js/course.js`. The build also zips `starter-kit/` into `_site/downloads/swimstore-kit.zip`, leaving out anything installed or generated.

What the tests hold in place:

- there are six lessons and five demonstrations, numbered in order;
- every lesson states its win, cites its sources, recommends a primary source, points to the tutor, links to the glossary and ends with a quiz of at least four questions;
- every quiz question has four options with the same number of words and nearly the same length, so that formatting gives nothing away;
- no lesson or demonstration gives away the assignment's answer;
- no page shows a real account, endpoint, connection string, email address or home folder: recorded runs say `ep-example-123456`;
- the glossary defines fifty terms, each once, and the tutor page has a section for each concept the lessons link to;
- the rubric on the assignments page matches the kit's `RUBRIC.md` and is worth 100 marks;
- the kit ships its assignment unsolved, starts with no account, pins a patched Next.js, migrates before it builds on Vercel, and is zipped with nothing from the instructor's folder and no secrets;
- every internal link and anchor resolves.

GitHub Actions runs the same checks on each pull request, installs the kit from its lock file and runs the kit's own gate and `npm audit`, and publishes the site from `main` to GitHub Pages once all of that passes.

## Adding a lesson

`NOTES.md` has the conventions and the invented cases already used. Copy `lessons/0001-why-postgres-and-what-neon-gives-you.html` as the pattern, and update the lesson count in `tests/content.test.ts`.

## Sources

Commands and claims are checked against the official documentation of Neon, Vercel, PostgreSQL, node-postgres and Claude, as read on 24 December 2026. The demonstrations' transcripts come from real runs: most against a Neon database running Postgres 18.7, the rest on the kit's own Postgres, and each label says which. The endpoint's name is replaced. Steps that need a Vercel or Neon account were not run for the site; they are quoted from the documentation and marked where they appear. Every source is listed on the resources page.

The swimmers Ada and Ben and every swim are invented, as are the organisations in the lessons' and the tutors' examples, and each page says so.

## Reuse

No open licence has been applied yet. Until one is, please link to the site rather than copying it. Quoted material belongs to its authors, and the fonts in `assets/fonts/` come with their own licences.
