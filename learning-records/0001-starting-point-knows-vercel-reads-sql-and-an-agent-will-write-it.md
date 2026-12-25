# Starting point: knows Vercel, reads SQL, and an agent will write it

There are two learners. The first is the instructor, who asked for the module with one line: assume the Vercel basics, and teach Neon as the Postgres backend for swimbot, a chatbot of their own that keeps its data in one JSON file. The second is the class the instructor will teach it to. Going by the earlier modules in this series, they are graduate students, mostly data scientists, who build for customers with coding agents. Nothing was asked of either learner before the build, so everything below is an assumption to test.

## Implications

- Start from Vercel and add one thing at a time. Projects, deployments, previews and environment variables are assumed. A database is the new part, and the first surprise is that Vercel's "database" is Neon's "project".
- Lean on what data scientists already know, and say where it stops. A constraint is a data-quality test that runs on every write. A migration is a versioned step in a pipeline. A connection pool is the engine object at the top of a notebook. Each lesson has an "In your language" note that makes the comparison and then breaks it.
- Expect fluent `SELECT` and little else. Constraints, migrations on a table that has rows, transactions and "a retry that changes nothing" get the time. Joins and grouping get almost none.
- Expect the reflex to let the model, or the agent, do it. An agent will reach for `CURRENT_DATE`, will add the new column to the first migration, and will give a tool an argument that the model should never choose. Demonstrations 2 to 5 each end with what an agent might do there, and the assignment has five questions to put to an agent's work.
- Teach the check, not only the command. Students will run commands against a database that holds a customer's rows. The habit the module wants is small: read the first line a command prints, know which database it names, and know the way back before you go on.
- Remove every dependency from the classroom. The kit's private Postgres and the scripted stand-in mean that nobody is stopped by a sign-up, a key, a quota or the room's network. The accounts come in the lab.
- No evidence of learning yet. The first record should come from the instructor's own run of the lab and of demonstration 5 on a real project. After that, from the class: who can say which database a command just changed, whose pool length ends up in a tool argument or a constant, and who tries the migration on a branch before production.
